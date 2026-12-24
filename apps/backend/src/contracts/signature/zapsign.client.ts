import { Injectable, Logger } from '@nestjs/common';
import type { ZapSignRubrica } from './zapsign-rubricas';

/**
 * Cliente HTTP da ZapSign (fase 16). Só o que a integração usa: criar o documento,
 * consultar o status e baixar o PDF assinado.
 *
 * Nada aqui registra o token nem o conteúdo do PDF — são, respectivamente, a credencial
 * da empresa e o contrato da cliente.
 *
 * Documentação lida em 22/12/2026 (docs.zapsign.com.br). A URL de API do sandbox não é
 * documentada: a ZapSign distingue os ambientes pela conta do token, e a resposta traz
 * `sandbox: true`. Por isso a base é a mesma nos dois casos e guardamos o booleano que a
 * própria API devolve, em vez de supor um host.
 */
export const ZAPSIGN_API_BASE = 'https://api.zapsign.com.br/api/v1';

/** Tempo máximo de espera: a mutation roda dentro do pedido da usuária. */
const TIMEOUT_MS = 20_000;

export interface ZapSignSignerInput {
  name: string;
  email?: string | null;
  phoneCountry?: string | null;
  phoneNumber?: string | null;
  cpf?: string | null;
  /** Identificador nosso, devolvido nos webhooks. */
  externalId: string;
}

export interface CreateDocumentInput {
  name: string;
  base64Pdf: string;
  signers: ZapSignSignerInput[];
  /** Id do contrato no SGS: volta no webhook e amarra o evento ao contrato. */
  externalId: string;
}

export interface ZapSignSigner {
  token: string;
  signUrl: string;
  name: string;
  email: string | null;
  status: string;
  signedAt: string | null;
  externalId: string | null;
}

export interface ZapSignDocument {
  token: string;
  status: string;
  sandbox: boolean;
  name: string;
  signedFileUrl: string | null;
  signers: ZapSignSigner[];
}

/** Erro já em pt-BR, pronto para virar UserError. */
export class ZapSignError extends Error {
  constructor(
    message: string,
    readonly status: number | null = null,
  ) {
    super(message);
    this.name = 'ZapSignError';
  }
}

interface RawSigner {
  token?: unknown;
  sign_url?: unknown;
  name?: unknown;
  email?: unknown;
  status?: unknown;
  signed_at?: unknown;
  external_id?: unknown;
}

interface RawDocument {
  token?: unknown;
  status?: unknown;
  sandbox?: unknown;
  name?: unknown;
  signed_file?: unknown;
  signers?: unknown;
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v : null;
}

@Injectable()
export class ZapSignClient {
  private readonly logger = new Logger(ZapSignClient.name);

  /**
   * Cria o documento e devolve os links de assinatura.
   *
   * `send_automatic_email: false` em todos os signatários: quem entrega o link é a
   * usuária, copiando da tela — foi o fluxo pedido, e evita cobrança de envio.
   */
  async createDocument(apiToken: string, input: CreateDocumentInput): Promise<ZapSignDocument> {
    const body = {
      name: input.name,
      base64_pdf: input.base64Pdf,
      external_id: input.externalId,
      lang: 'pt-br',
      // Nós mesmos entregamos os links; a ZapSign não dispara e-mail nem WhatsApp.
      disable_signer_emails: true,
      signers: input.signers.map((s) => ({
        name: s.name,
        email: s.email ?? '',
        phone_country: s.phoneCountry ?? '',
        phone_number: s.phoneNumber ?? '',
        auth_mode: 'assinaturaTela',
        send_automatic_email: false,
        send_automatic_whatsapp: false,
        external_id: s.externalId,
        ...(s.cpf ? { require_cpf: true, cpf: s.cpf } : {}),
      })),
    };
    const raw = await this.request<RawDocument>(apiToken, 'POST', '/docs/', body);
    return this.parseDocument(raw);
  }

  /**
   * Posiciona as assinaturas no documento (ZapSign chama de rubricas). Sem isto, a
   * assinatura entra só na página de assinaturas que eles anexam no fim; com isto, ela
   * é carimbada sobre a linha do contrato. Um POST novo substitui as rubricas anteriores,
   * e `[]` cancela o posicionamento.
   */
  async placeSignatures(
    apiToken: string,
    docToken: string,
    rubricas: ZapSignRubrica[],
  ): Promise<void> {
    await this.request<unknown>(
      apiToken,
      'POST',
      `/docs/${encodeURIComponent(docToken)}/place-signatures/`,
      { rubricas },
    );
  }

  /** Status atual do documento. `signedFileUrl` expira em 60 minutos. */
  async getDocument(apiToken: string, docToken: string): Promise<ZapSignDocument> {
    const raw = await this.request<RawDocument>(
      apiToken,
      'GET',
      `/docs/${encodeURIComponent(docToken)}/`,
    );
    return this.parseDocument(raw);
  }

  /**
   * Cadastra o webhook na conta ZapSign do cliente, para ele não ter que entrar no painel
   * deles. A ZapSign aceita vários webhooks por conta: este entra ao lado dos que já
   * existirem, sem mexer neles.
   *
   * Devolve o id do webhook criado — é ele que evita cadastrar duas vezes.
   */
  async createWebhook(
    apiToken: string,
    url: string,
    type: string,
    headers: { name: string; value: string }[] = [],
  ): Promise<string> {
    const raw = await this.request<{ id?: unknown }>(apiToken, 'POST', '/user/company/webhook/', {
      url,
      type,
      headers,
    });
    const id = raw.id;
    if (typeof id === 'number') return String(id);
    const asText = str(id);
    if (!asText) {
      throw new ZapSignError('A ZapSign criou o webhook mas não devolveu o identificador.');
    }
    return asText;
  }

  /** Baixa o PDF assinado da URL temporária que a ZapSign devolve. */
  async downloadSignedFile(url: string): Promise<Buffer> {
    const res = await this.fetchWithTimeout(url, { method: 'GET' });
    if (!res.ok) {
      throw new ZapSignError('Não foi possível baixar o documento assinado.', res.status);
    }
    return Buffer.from(await res.arrayBuffer());
  }

  private parseDocument(raw: RawDocument): ZapSignDocument {
    const token = str(raw.token);
    if (!token) {
      throw new ZapSignError('A ZapSign respondeu sem o identificador do documento.');
    }
    const signers = Array.isArray(raw.signers) ? (raw.signers as RawSigner[]) : [];
    return {
      token,
      status: str(raw.status) ?? 'pending',
      sandbox: raw.sandbox === true,
      name: str(raw.name) ?? '',
      signedFileUrl: str(raw.signed_file),
      signers: signers.map((s) => ({
        token: str(s.token) ?? '',
        signUrl: str(s.sign_url) ?? '',
        name: str(s.name) ?? '',
        email: str(s.email),
        status: str(s.status) ?? 'new',
        signedAt: str(s.signed_at),
        externalId: str(s.external_id),
      })),
    };
  }

  private async request<T>(
    apiToken: string,
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<T> {
    const res = await this.fetchWithTimeout(`${ZAPSIGN_API_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    if (!res.ok) {
      // O corpo do erro pode citar campos do documento: fica no log do servidor, resumido,
      // e a usuária recebe a mensagem traduzida.
      const text = await res.text().catch(() => '');
      this.logger.warn(`ZapSign ${method} ${path} => ${res.status} ${text.slice(0, 300)}`);
      throw new ZapSignError(this.messageFor(res.status), res.status);
    }
    return (await res.json()) as T;
  }

  private messageFor(status: number): string {
    if (status === 401 || status === 403) {
      return 'A ZapSign recusou o token. Confira a credencial em Configurações.';
    }
    if (status === 404) return 'Documento não encontrado na ZapSign.';
    if (status === 429) return 'A ZapSign pediu para aguardar um pouco. Tente de novo em instantes.';
    if (status >= 500) return 'A ZapSign está indisponível agora. Tente de novo em alguns minutos.';
    return 'A ZapSign recusou o envio. Confira os dados do contrato e tente de novo.';
  }

  private async fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      return await fetch(url, { ...init, signal: ctrl.signal });
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') {
        throw new ZapSignError('A ZapSign demorou demais para responder. Tente de novo.');
      }
      throw new ZapSignError('Não foi possível falar com a ZapSign. Verifique a conexão.');
    } finally {
      clearTimeout(timer);
    }
  }
}
