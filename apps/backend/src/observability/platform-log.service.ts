import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  MESSAGE_MAX,
  STACK_MAX,
  URL_MAX,
  USER_AGENT_MAX,
  cleanText,
  normalizeEmail,
  truncate,
} from './platform-log.redact';

export type PlatformLogKind = 'server_error' | 'client_error' | 'auth';

export interface PlatformLogEntry {
  kind: PlatformLogKind;
  message: string;
  organizationId?: string | null;
  userId?: string | null;
  actorEmail?: string | null;
  code?: string | null;
  operation?: string | null;
  stack?: string | null;
  requestId?: string | null;
  url?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * Quick 261209-log: escreve no platform_log.
 *
 * `record` é `void` e engole o próprio erro de propósito: se gravar log falhar
 * (banco fora, coluna errada), quem estava respondendo à pessoa não pode quebrar
 * por causa disso. A falha do log vai para o stdout, que é o último recurso.
 */
@Injectable()
export class PlatformLogService {
  private readonly logger = new Logger(PlatformLogService.name);

  constructor(private readonly prisma: PrismaService) {}

  record(entry: PlatformLogEntry): void {
    void this.write(entry).catch((err: unknown) => {
      this.logger.error(
        `Falha ao gravar platform_log (${entry.kind}): ${String(err)}`,
      );
    });
  }

  /** Mesma gravação, esperável — para os testes e para quem já está em async. */
  async write(entry: PlatformLogEntry): Promise<void> {
    await this.prisma.platformLog.create({
      data: {
        kind: entry.kind,
        organizationId: entry.organizationId ?? null,
        userId: entry.userId ?? null,
        actorEmail: normalizeEmail(entry.actorEmail),
        code: entry.code ? truncate(entry.code, 60) : null,
        operation: entry.operation ? truncate(entry.operation, 120) : null,
        message: cleanText(entry.message, MESSAGE_MAX) ?? 'Erro sem mensagem.',
        stack: entry.stack ? truncate(entry.stack, STACK_MAX) : null,
        requestId: entry.requestId ? truncate(entry.requestId, 64) : null,
        url: cleanText(entry.url, URL_MAX),
        userAgent: cleanText(entry.userAgent, USER_AGENT_MAX),
        metadata: (entry.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  /** Retenção: log não é ledger, passa de 90 dias e vai embora. */
  async purgeOlderThan(days: number, now = new Date()): Promise<number> {
    const limit = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
    const { count } = await this.prisma.platformLog.deleteMany({
      where: { createdAt: { lt: limit } },
    });
    return count;
  }
}
