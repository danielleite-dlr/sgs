import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { recordAudit } from '../../common/audit-log';
import { TenantContextService } from '../../database/tenant-context.service';
import type { TenantPrismaClient } from '../../database/types';
import { ContractAcceptanceService } from '../acceptance/contract-acceptance.service';
import { ContractPdfService } from '../acceptance/contract-pdf.service';
import type { SignatureSpot } from '../acceptance/pdf/pdf-rich-text';
import { ContractError, mapContractError, type ContractUserError } from '../contract-errors';
import { lockContract } from '../contract-lock';
import { refreshContractVersionTx, loadReadinessInputTx } from '../contract-render';
import {
  formatMissingMessage,
  missingRequiredFields,
} from '../domain/contract-required-fields';
import { loadEffectiveSettings } from '../contract-settings.service';
import { ZapSignClient, ZapSignError, type ZapSignDocument } from './zapsign.client';
import { rubricasFromSpots } from './zapsign-rubricas';

/** Status em que ainda faz sentido mandar para assinatura. */
const SENDABLE = ['draft', 'awaiting_acceptance', 'active'];

export interface SignatureSignerView {
  party: 'contractor' | 'studio';
  name: string;
  email: string | null;
  signUrl: string;
  status: string;
  signedAt: Date | null;
}

export interface SignatureRequestView {
  id: string;
  provider: string;
  docToken: string;
  status: string;
  sandbox: boolean;
  version: number;
  hasSignedFile: boolean;
  refusedReason: string | null;
  createdAt: Date;
  signers: SignatureSignerView[];
}

export interface SignedDocumentView {
  filename: string;
  base64: string;
  sha256: string;
  sizeBytes: number;
  signedAt: Date | null;
}

export interface SignaturePayload {
  request: SignatureRequestView | null;
  errors: ContractUserError[];
}

interface PreparedSend {
  versionId: string;
  version: number;
  code: string;
  apiToken: string;
  sandboxExpected: boolean;
  contractorName: string;
  contractorEmail: string | null;
  contractorCpf: string | null;
  studioName: string;
  studioEmail: string;
}

@Injectable()
export class ContractSignatureService {
  private readonly logger = new Logger(ContractSignatureService.name);

  constructor(
    private readonly tenant: TenantContextService,
    private readonly zapsign: ZapSignClient,
    private readonly acceptance: ContractAcceptanceService,
    private readonly pdf: ContractPdfService,
  ) {}

  /**
   * Manda o contrato para a ZapSign e devolve os links de assinatura.
   *
   * Em três tempos de propósito: a chamada HTTP fica **fora** da transação, porque
   * segurar uma conexão do banco enquanto se espera um serviço externo é o caminho curto
   * para travar o pool. O preço é que, se a gravação falhar depois de a ZapSign aceitar,
   * fica um documento solto lá — por isso o `external_id` leva o id do contrato, e o erro
   * vai para o log com o token do documento.
   */
  async generate(orgId: string, memberId: string, contractId: string): Promise<SignaturePayload> {
    try {
      const prep = await this.prepare(orgId, memberId, contractId);
      const pdfData = await this.acceptance.pdfDataForOwner(orgId, contractId);
      if (!pdfData) {
        throw new ContractError('CONTRACT_NOT_FOUND', 'Contrato não encontrado.', 'id');
      }
      // O arquivo que a cliente recebe para assinar não leva o carimbo de "documento não
      // aceito": ele existe para a dona distinguir uma via interna da final.
      const { buffer, signatures } = await this.pdf.renderWithSignatures({
        ...pdfData,
        notice: null,
      });

      const doc = await this.zapsign.createDocument(prep.apiToken, {
        // Mesmo nome do PDF que a cliente baixa: número, de quem é e a data do evento.
        name: pdfData.fileName?.replace(/\.pdf$/i, '') ?? `Contrato ${prep.code}`,
        base64Pdf: buffer.toString('base64'),
        externalId: contractId,
        signers: [
          {
            name: prep.contractorName,
            email: prep.contractorEmail,
            cpf: prep.contractorCpf,
            externalId: 'contractor',
          },
          { name: prep.studioName, email: prep.studioEmail, externalId: 'studio' },
        ],
      });

      await this.placeSignatures(prep.apiToken, doc, signatures);

      return { request: await this.persist(orgId, memberId, contractId, prep, doc), errors: [] };
    } catch (e) {
      if (e instanceof ZapSignError) {
        return { request: null, errors: [{ code: 'ZAPSIGN_ERROR', message: e.message, field: null }] };
      }
      const m = mapContractError(e);
      if (m) return { request: null, errors: [m] };
      throw e;
    }
  }

  /**
   * Pede à ZapSign que carimbe cada assinatura sobre a linha do contrato.
   *
   * Vai depois da criação porque o endpoint é outro e precisa do token de cada
   * signatário. Se falhar, o envio **não** é desfeito: o documento já existe e os links
   * valem — a assinatura apenas cai na página de assinaturas da ZapSign, como antes.
   */
  private async placeSignatures(
    apiToken: string,
    doc: ZapSignDocument,
    spots: SignatureSpot[],
  ): Promise<void> {
    const tokenByParty: Partial<Record<SignatureSpot['party'], string>> = {};
    for (const s of doc.signers) {
      if (s.externalId === 'contractor' || s.externalId === 'studio') {
        if (s.token) tokenByParty[s.externalId] = s.token;
      }
    }
    const rubricas = rubricasFromSpots(spots, tokenByParty);
    if (rubricas.length === 0) return;
    try {
      await this.zapsign.placeSignatures(apiToken, doc.token, rubricas);
    } catch (e) {
      this.logger.warn(
        `ZapSign: documento ${doc.token} criado, mas o posicionamento das assinaturas falhou: ${
          e instanceof Error ? e.message : String(e)
        }`,
      );
    }
  }

  /** Valida, atualiza a versão e junta tudo o que a chamada externa vai precisar. */
  private prepare(orgId: string, memberId: string, contractId: string): Promise<PreparedSend> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const locked = await lockContract(tx, contractId);
      if (!SENDABLE.includes(locked.status)) {
        throw new ContractError(
          'CONTRACT_NOT_SENDABLE',
          'Não é possível enviar este contrato para assinatura.',
          'id',
        );
      }
      const missing = missingRequiredFields(await loadReadinessInputTx(tx, orgId, contractId));
      if (missing.length > 0) {
        throw new ContractError('CONTRACT_INCOMPLETE', formatMissingMessage(missing), 'missing');
      }

      const settings = await loadEffectiveSettings(tx, orgId);
      const apiToken = await this.rawToken(tx, orgId);
      if (!apiToken) {
        throw new ContractError(
          'ZAPSIGN_NOT_CONFIGURED',
          'Configure o token da ZapSign em Contratos > Configurações antes de enviar.',
          'zapsign',
        );
      }
      const studioEmail = settings.zapsign.signerEmail;
      if (!studioEmail) {
        throw new ContractError(
          'ZAPSIGN_NO_SIGNER',
          'Informe quem assina pelo studio em Contratos > Configurações.',
          'zapsign.signerEmail',
        );
      }

      // D-18: a versão enviada é sempre a atual, no layout novo.
      const refreshed = await refreshContractVersionTx(tx, orgId, contractId, memberId);
      const version = await tx.contractVersion.findUniqueOrThrow({
        where: { uq_cv_contract_version: { contractId, version: refreshed.version } },
        select: { id: true },
      });

      const contract = await tx.contract.findUniqueOrThrow({
        where: { id: contractId },
        select: {
          code: true,
          contractorClientId: true,
          brideClientId: true,
        },
      });
      const client = await tx.client.findUniqueOrThrow({
        where: { id: contract.contractorClientId ?? contract.brideClientId },
        select: { fullName: true, email: true, cpf: true },
      });

      return {
        versionId: version.id,
        version: refreshed.version,
        code: contract.code,
        apiToken,
        sandboxExpected: settings.zapsign.sandbox,
        contractorName: client.fullName,
        contractorEmail: client.email,
        contractorCpf: client.cpf,
        studioName: settings.zapsign.signerName || settings.studio.name || 'Studio',
        studioEmail,
      };
    });
  }

  /** O token em claro só é lido aqui; a view pública nunca o carrega. */
  private async rawToken(tx: TenantPrismaClient, orgId: string): Promise<string | null> {
    const row = await tx.contractSettings.findUnique({
      where: { organizationId: orgId },
      select: { zapsignApiToken: true },
    });
    return row?.zapsignApiToken ?? null;
  }

  private persist(
    orgId: string,
    memberId: string,
    contractId: string,
    prep: PreparedSend,
    doc: ZapSignDocument,
  ): Promise<SignatureRequestView> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const request = await tx.contractSignatureRequest.create({
        data: {
          organizationId: orgId,
          contractId,
          versionId: prep.versionId,
          provider: 'zapsign',
          docToken: doc.token,
          status: 'pending',
          sandbox: doc.sandbox,
          createdBy: memberId,
        },
        select: { id: true, createdAt: true },
      });

      for (const party of ['contractor', 'studio'] as const) {
        const s =
          doc.signers.find((x) => x.externalId === party) ??
          doc.signers[party === 'contractor' ? 0 : 1];
        if (!s) continue;
        await tx.contractSignatureSigner.create({
          data: {
            organizationId: orgId,
            requestId: request.id,
            party,
            name: s.name || (party === 'studio' ? prep.studioName : prep.contractorName),
            email: s.email,
            signerToken: s.token,
            signUrl: s.signUrl,
            status: s.status,
          },
        });
      }

      await tx.contract.update({
        where: { id: contractId },
        data: { status: 'awaiting_acceptance', linkGeneratedAt: new Date() },
      });
      await recordAudit(tx, {
        orgId,
        actorMemberId: memberId,
        action: 'contract.signature.generate',
        entityType: 'contract',
        entityId: contractId,
        // Sem token da API e sem link: o registro diz o que houve, não como entrar.
        metadata: { version: prep.version, sandbox: doc.sandbox, provider: 'zapsign' },
      });

      const view = await this.loadRequestTx(tx, request.id);
      if (!view) throw new Error('signature request disappeared right after creation');
      return view;
    });
  }

  /**
   * A via assinada pelas duas partes, para a tela oferecer o download.
   *
   * O arquivo vem do banco: o webhook o baixa no momento em que o documento fecha, porque
   * a URL da ZapSign vale 60 minutos. Se aquele download tiver falhado (a gravação é
   * tolerante de propósito, para não perder a assinatura), busca-se uma vez agora e
   * guarda-se — daí em diante é leitura pura.
   */
  async signedDocument(orgId: string, contractId: string): Promise<SignedDocumentView | null> {
    const found = await this.tenant.runWithTenant(orgId, async (tx) => {
      const row = await tx.contractSignatureRequest.findFirst({
        where: { contractId, status: 'signed' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          docToken: true,
          signedFile: true,
          signedFileSha256: true,
          signedFileSize: true,
          signers: { select: { signedAt: true } },
        },
      });
      if (!row) return null;
      const signedAt = row.signers
        .map((x) => x.signedAt)
        .filter((d): d is Date => d != null)
        .sort((a, b) => b.getTime() - a.getTime())[0];
      return { ...row, signedAt: signedAt ?? null };
    });
    if (!found) return null;

    let bytes: Buffer | null = found.signedFile ? Buffer.from(found.signedFile) : null;
    let sha = found.signedFileSha256;
    if (!bytes) {
      bytes = await this.fetchSignedFile(orgId, found.id, found.docToken);
      sha = bytes ? createHash('sha256').update(bytes).digest('hex') : null;
    }
    if (!bytes || !sha) return null;

    const data = await this.acceptance.pdfDataForOwner(orgId, contractId);
    const base = data?.fileName?.replace(/\.pdf$/i, '') ?? `contrato-${data?.code ?? contractId}`;
    return {
      filename: `${base} - ASSINADO.pdf`,
      base64: bytes.toString('base64'),
      sha256: sha,
      sizeBytes: found.signedFileSize ?? bytes.length,
      signedAt: found.signedAt,
    };
  }

  /** Segunda tentativa de baixar a via assinada, quando o webhook não conseguiu. */
  private async fetchSignedFile(
    orgId: string,
    requestId: string,
    docToken: string,
  ): Promise<Buffer | null> {
    const apiToken = await this.tenant.runWithTenant(orgId, (tx) => this.rawToken(tx, orgId));
    if (!apiToken) return null;
    try {
      const doc = await this.zapsign.getDocument(apiToken, docToken);
      if (!doc.signedFileUrl) return null;
      const file = await this.zapsign.downloadSignedFile(doc.signedFileUrl);
      const bytes = new Uint8Array(file);
      await this.tenant.runWithTenant(orgId, (tx) =>
        tx.contractSignatureRequest.update({
          where: { id: requestId },
          data: {
            signedFile: bytes,
            signedFileSha256: createHash('sha256').update(bytes).digest('hex'),
            signedFileSize: bytes.length,
          },
        }),
      );
      return file;
    } catch {
      this.logger.warn('Não foi possível obter o documento assinado na ZapSign agora.');
      return null;
    }
  }

  /** Último pedido de assinatura do contrato, para a tela mostrar os links. */
  latest(orgId: string, contractId: string): Promise<SignatureRequestView | null> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const row = await tx.contractSignatureRequest.findFirst({
        where: { contractId },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });
      return row ? this.loadRequestTx(tx, row.id) : null;
    });
  }

  private async loadRequestTx(
    tx: TenantPrismaClient,
    id: string,
  ): Promise<SignatureRequestView | null> {
    const r = await tx.contractSignatureRequest.findUnique({
      where: { id },
      select: {
        id: true,
        provider: true,
        docToken: true,
        status: true,
        sandbox: true,
        refusedReason: true,
        createdAt: true,
        signedFileSha256: true,
        version: { select: { version: true } },
        signers: {
          orderBy: { party: 'asc' },
          select: {
            party: true,
            name: true,
            email: true,
            signUrl: true,
            status: true,
            signedAt: true,
          },
        },
      },
    });
    if (!r) return null;
    return {
      id: r.id,
      provider: r.provider,
      docToken: r.docToken,
      status: r.status,
      sandbox: r.sandbox,
      version: r.version.version,
      hasSignedFile: !!r.signedFileSha256,
      refusedReason: r.refusedReason,
      createdAt: r.createdAt,
      signers: r.signers.map((s) => ({
        party: s.party as 'contractor' | 'studio',
        name: s.name,
        email: s.email,
        signUrl: s.signUrl,
        status: s.status,
        signedAt: s.signedAt,
      })),
    };
  }
}
