import { Injectable, Logger } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { createHash } from 'node:crypto';
import { recordAudit } from '../../common/audit-log';
import { isUuid, TenantContextService } from '../../database/tenant-context.service';
import type { TenantPrismaClient } from '../../database/types';
import { ZapSignClient } from './zapsign.client';

export interface ZapSignWebhookBody {
  event_type?: unknown;
  token?: unknown;
  status?: unknown;
  external_id?: unknown;
  signed_file?: unknown;
  signers?: unknown;
}

interface RawSigner {
  token?: unknown;
  status?: unknown;
  signed_at?: unknown;
  external_id?: unknown;
}

const str = (v: unknown): string | null =>
  typeof v === 'string' && v.trim() ? v : null;

/** Comparação em tempo constante; comprimentos diferentes já são "não confere". */
function secretMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

@Injectable()
export class ZapSignWebhookService {
  private readonly logger = new Logger(ZapSignWebhookService.name);

  constructor(
    private readonly tenant: TenantContextService,
    private readonly zapsign: ZapSignClient,
  ) {}

  /**
   * A empresa vem na URL (ver o controller) e o segredo no header. Confere-se o segredo
   * antes de qualquer escrita; o id na URL sozinho não dá acesso a nada.
   */
  async handle(orgId: string, body: ZapSignWebhookBody, secret: string): Promise<void> {
    const docToken = str(body.token);
    if (!docToken || !isUuid(orgId)) return;

    await this.tenant.runWithTenant(orgId, async (tx) => {
      const settings = await tx.contractSettings.findUnique({
        where: { organizationId: orgId },
        select: { zapsignWebhookSecret: true },
      });
      const expected = settings?.zapsignWebhookSecret ?? '';
      if (!expected || !secretMatches(secret, expected)) {
        // Não diz o que houve a quem chamou: do lado de fora, todo callback vira 200.
        this.logger.warn('Callback da ZapSign com segredo inválido foi ignorado.');
        return;
      }
      const request = await tx.contractSignatureRequest.findFirst({
        where: { docToken },
        select: { id: true },
      });
      if (!request) {
        this.logger.warn('Callback da ZapSign para documento desconhecido.');
        return;
      }
      await this.apply(tx, orgId, request.id, body);
    });
  }

  private async apply(
    tx: TenantPrismaClient,
    orgId: string,
    requestId: string,
    body: ZapSignWebhookBody,
  ): Promise<void> {
    const event = str(body.event_type) ?? '';
    const request = await tx.contractSignatureRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true, contractId: true, signedFileSha256: true },
    });
    if (!request) return;
    // Já fechado: reenvio do mesmo evento não refaz nada (a ZapSign reenvia o que não
    // recebeu 200, e `doc_signed` chega uma vez por signatário).
    if (request.status !== 'pending') return;

    const signers = Array.isArray(body.signers) ? (body.signers as RawSigner[]) : [];
    for (const s of signers) {
      const token = str(s.token);
      if (!token) continue;
      const signedAt = str(s.signed_at);
      await tx.contractSignatureSigner.updateMany({
        where: { requestId, signerToken: token },
        data: {
          status: str(s.status) ?? 'new',
          signedAt: signedAt ? new Date(signedAt) : null,
        },
      });
    }

    if (event === 'doc_refused') {
      await tx.contractSignatureRequest.update({
        where: { id: requestId },
        data: { status: 'refused', refusedReason: 'Documento recusado na ZapSign.' },
      });
      await recordAudit(tx, {
        orgId,
        actorMemberId: null,
        action: 'contract.signature.refused',
        entityType: 'contract',
        entityId: request.contractId,
        metadata: { provider: 'zapsign' },
      });
      return;
    }

    // `doc_signed` dispara a cada signatário; o documento só acabou quando o status do
    // documento é "signed".
    if (str(body.status) !== 'signed') return;

    await this.storeSignedFile(tx, requestId, str(body.signed_file));
    await tx.contractSignatureRequest.update({
      where: { id: requestId },
      data: { status: 'signed' },
    });
    const contract = await tx.contract.findUnique({
      where: { id: request.contractId },
      select: { currentVersion: true },
    });
    await tx.contract.update({
      where: { id: request.contractId },
      data: {
        status: 'active',
        acceptedAt: new Date(),
        acceptanceSource: 'zapsign',
        acceptedVersion: contract?.currentVersion ?? undefined,
      },
    });
    await recordAudit(tx, {
      orgId,
      actorMemberId: null,
      action: 'contract.signature.signed',
      entityType: 'contract',
      entityId: request.contractId,
      metadata: { provider: 'zapsign' },
    });
  }

  /** A URL do PDF assinado expira em 60 minutos: baixamos agora e guardamos os bytes. */
  private async storeSignedFile(
    tx: TenantPrismaClient,
    requestId: string,
    url: string | null,
  ): Promise<void> {
    if (!url) return;
    try {
      const file = await this.zapsign.downloadSignedFile(url);
      // Cópia para um ArrayBuffer próprio: é o que o campo Bytes do Prisma aceita.
      const bytes = new Uint8Array(file);
      await tx.contractSignatureRequest.update({
        where: { id: requestId },
        data: {
          signedFile: bytes,
          signedFileSha256: createHash('sha256').update(bytes).digest('hex'),
          signedFileSize: bytes.length,
        },
      });
    } catch {
      // O contrato continua assinado mesmo sem o arquivo em mãos; dá para buscar depois.
      this.logger.warn('Não foi possível baixar o PDF assinado agora.');
    }
  }
}
