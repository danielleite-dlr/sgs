import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export interface AdminLogFilter {
  organizationId?: string | null;
  from?: Date | string | null;
  to?: Date | string | null;
  action?: string | null;
  kind?: string | null;
  search?: string | null;
  limit?: number | null;
  offset?: number | null;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;

export function pageWindow(filter: AdminLogFilter): {
  limit: number;
  offset: number;
} {
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, Math.trunc(filter.limit ?? DEFAULT_LIMIT)),
  );
  const offset = Math.max(0, Math.trunc(filter.offset ?? 0));
  return { limit, offset };
}

/** Texto de busca utilizável, ou null: string vazia não deve filtrar nada. */
export function searchTerm(value?: string | null): string | null {
  const term = (value ?? '').trim();
  return term === '' ? null : term;
}

function instant(value?: Date | string | null): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

interface AuditRow {
  id: string;
  organization_id: string | null;
  organization_name: string | null;
  actor_member_id: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  created_at: Date;
  total_count: bigint;
}

/**
 * Quick 261209-log: leitura dos logs pelo painel de plataforma.
 *
 * A atividade (audit_log) sai por `admin_list_audit`, função SECURITY DEFINER:
 * a tabela tem RLS FORCE e nem o owner lê sem `app.current_organization`, e a
 * função confere `is_platform_admin` no banco a cada chamada — o mesmo desenho
 * de `admin_list_clients`. O platform_log não tem RLS (é tabela de plataforma),
 * então sai por Prisma direto.
 */
@Injectable()
export class AdminLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async activity(
    adminUserId: string,
    filter: AdminLogFilter = {},
  ): Promise<{ entries: Record<string, unknown>[]; total: number }> {
    const { limit, offset } = pageWindow(filter);
    const rows = await this.prisma.$queryRaw<AuditRow[]>`
      SELECT * FROM admin_list_audit(
        ${adminUserId}::uuid,
        ${filter.organizationId ?? null}::uuid,
        ${instant(filter.from)}::timestamptz,
        ${instant(filter.to)}::timestamptz,
        ${filter.action ?? null}::text,
        ${searchTerm(filter.search)}::text,
        ${limit}::int,
        ${offset}::int
      )`;
    return {
      entries: rows.map((r) => ({
        id: r.id,
        createdAt: r.created_at,
        organizationId: r.organization_id,
        organizationName: r.organization_name,
        actorMemberId: r.actor_member_id,
        actorName: r.actor_name,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        reason: r.reason,
        metadata: r.metadata ?? {},
      })),
      total: rows.length > 0 ? Number(rows[0].total_count) : 0,
    };
  }

  async actions(adminUserId: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<{ action: string }[]>`
      SELECT * FROM admin_list_audit_actions(${adminUserId}::uuid)`;
    return rows.map((r) => r.action);
  }

  async system(
    filter: AdminLogFilter = {},
  ): Promise<{ entries: Record<string, unknown>[]; total: number }> {
    const { limit, offset } = pageWindow(filter);
    const term = searchTerm(filter.search);
    const from = instant(filter.from);
    const to = instant(filter.to);
    const where: Prisma.PlatformLogWhereInput = {
      ...(filter.organizationId ? { organizationId: filter.organizationId } : {}),
      ...(filter.kind ? { kind: filter.kind } : {}),
      ...(from || to
        ? { createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lt: to } : {}) } }
        : {}),
      ...(term
        ? {
            OR: [
              { message: { contains: term, mode: 'insensitive' } },
              { code: { contains: term, mode: 'insensitive' } },
              { operation: { contains: term, mode: 'insensitive' } },
              { actorEmail: { contains: term, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.platformLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        skip: offset,
        include: { organization: { select: { tradeName: true } } },
      }),
      this.prisma.platformLog.count({ where }),
    ]);
    return {
      entries: rows.map((r) => ({
        id: r.id,
        createdAt: r.createdAt,
        kind: r.kind,
        organizationId: r.organizationId,
        organizationName: r.organization?.tradeName ?? null,
        userId: r.userId,
        actorEmail: r.actorEmail,
        code: r.code,
        operation: r.operation,
        message: r.message,
        stack: r.stack,
        requestId: r.requestId,
        url: r.url,
        userAgent: r.userAgent,
        metadata: r.metadata ?? {},
      })),
      total,
    };
  }
}
