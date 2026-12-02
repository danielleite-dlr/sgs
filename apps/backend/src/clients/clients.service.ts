import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TenantContextService } from '../database/tenant-context.service';
import { normalizeCpf } from './cpf.util';
import {
  ClientHistoryFiltersInput,
  loadClientHistory,
  loadClientOverview,
} from './client-overview';
import {
  ClientFieldError,
  createClientTx,
  updateClientTx,
  validateClientFields,
} from './client-tx';
import { CreateClientInput, UpdateClientInput } from './dto/client.input';

export interface UserError {
  code: string;
  message: string;
  field?: string | null;
}

const errPayload = (code: string, message: string, field?: string) => ({
  client: null,
  errors: [{ code, message, field: field ?? null }] as UserError[],
});

/**
 * ClientsService — CRUD for client profiles (CLI-01).
 *
 * Business rules:
 *   - createClient requires fullName + at least one of (phone, email)
 *   - CPF is optional; when provided, must pass Brazilian checksum validation
 *   - CPF is stored and looked up in normalized (digits-only) form
 *   - Duplicate CPF/phone/email is NOT blocked — clientsByField supports
 *     the UI showing duplicates before the attendant decides (D-22)
 *   - clientHistory agrega agendamentos, comandas (fechadas e abertas) e pagamentos de contrato;
 *     clientOverview traz a situação (grupos de noiva, contratos, próximos atendimentos)
 *
 * All DB ops are wrapped in runWithTenant (RLS enforced by PostgreSQL).
 */
const ACCENTED = 'áàâãäåéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ';
const PLAIN = 'aaaaaaeeeeiiiiooooouuuucnAAAAAAEEEEIIIIOOOOOUUUUCN';
const NON_DIGIT = '[^0-9]';

/** Minúsculas e sem acento (mesma regra do `unaccentSql`). */
function unaccent(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const unaccentSql = (col: string) =>
  Prisma.sql`lower(translate(coalesce(${Prisma.raw(col)}, ''), ${ACCENTED}, ${PLAIN}))`;
const digitsSql = (col: string) =>
  Prisma.sql`regexp_replace(coalesce(${Prisma.raw(col)}, ''), ${NON_DIGIT}, '', 'g')`;

/**
 * Condição de busca de clientes: nome sem acento com todas as palavras; e-mail; telefone
 * (phone/phone2/phone3) só pelos dígitos; CPF pelos dígitos.
 */
export function clientSearchCondition(search: string): Prisma.Sql {
  const words = unaccent(search).split(/\s+/).filter(Boolean);
  const conds: Prisma.Sql[] = [
    Prisma.join(
      words.map((w) => Prisma.sql`${unaccentSql('full_name')} LIKE ${`%${likeEscape(w)}%`}`),
      ' AND ',
    ),
    Prisma.sql`lower(coalesce(email, '')) LIKE ${`%${likeEscape(search.toLowerCase())}%`}`,
    Prisma.sql`coalesce(phone, '') LIKE ${`%${likeEscape(search)}%`}`,
  ];
  const digits = search.replace(/\D/g, '');
  if (digits.length >= 3) {
    const like = `%${digits}%`;
    for (const col of ['phone', 'phone2', 'phone3']) {
      conds.push(Prisma.sql`${digitsSql(col)} LIKE ${like}`);
    }
    conds.push(Prisma.sql`coalesce(cpf, '') LIKE ${like}`);
  }
  return Prisma.join(conds, ' OR ');
}

@Injectable()
export class ClientsService {
  constructor(private readonly tenant: TenantContextService) {}

  async list(
    orgId: string,
    opts: { search?: string; limit?: number; offset?: number } = {},
  ) {
    const limit = Math.min(opts.limit ?? 20, 100);
    const offset = opts.offset ?? 0;
    const search = opts.search?.trim();

    return this.tenant.runWithTenant(orgId, async (tx) => {
      if (!search) {
        const where: Prisma.ClientWhereInput = { deletedAt: null };
        const [rows, totalCount] = await Promise.all([
          tx.client.findMany({ where, orderBy: { fullName: 'asc' }, take: limit, skip: offset }),
          tx.client.count({ where }),
        ]);
        return { rows, totalCount };
      }

      // Busca em SQL: nome sem acento (todas as palavras, qualquer ordem) e telefones
      // ignorando a máscara — os telefones estão gravados em formatos variados.
      const cond = clientSearchCondition(search);
      const hits = await tx.$queryRaw<{ id: string; total: bigint }[]>(Prisma.sql`
        SELECT id, count(*) OVER () AS total
        FROM clients
        WHERE organization_id = ${orgId}::uuid AND deleted_at IS NULL AND (${cond})
        ORDER BY full_name ASC, id ASC
        LIMIT ${limit} OFFSET ${offset}
      `);
      let totalCount = hits.length > 0 ? Number(hits[0].total) : 0;
      if (hits.length === 0 && offset > 0) {
        const [{ total }] = await tx.$queryRaw<{ total: bigint }[]>(Prisma.sql`
          SELECT count(*) AS total FROM clients
          WHERE organization_id = ${orgId}::uuid AND deleted_at IS NULL AND (${cond})
        `);
        totalCount = Number(total);
      }
      const found = await tx.client.findMany({ where: { id: { in: hits.map((h) => h.id) } } });
      const byId = new Map(found.map((c) => [c.id, c]));
      const rows = hits.map((h) => byId.get(h.id)).filter((c): c is NonNullable<typeof c> => !!c);
      return { rows, totalCount };
    });
  }

  async byId(orgId: string, id: string) {
    return this.tenant.runWithTenant(orgId, (tx) =>
      tx.client.findFirst({ where: { id, deletedAt: null } }),
    );
  }

  async byField(
    orgId: string,
    f: {
      cpf?: string;
      phone?: string;
      email?: string;
      excludeId?: string;
    },
  ) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const conditions: Prisma.ClientWhereInput[] = [];
      if (f.cpf) conditions.push({ cpf: normalizeCpf(f.cpf) });
      if (f.phone) conditions.push({ phone: f.phone });
      if (f.email) conditions.push({ email: f.email.toLowerCase() });
      if (conditions.length === 0) return [];

      return tx.client.findMany({
        where: {
          deletedAt: null,
          OR: conditions,
          ...(f.excludeId ? { NOT: { id: f.excludeId } } : {}),
        },
        take: 10,
      });
    });
  }

  async create(orgId: string, input: CreateClientInput) {
    const problem = validateClientFields(input, 'create');
    if (problem) return errPayload(problem.code, problem.message, problem.field ?? undefined);

    try {
      return await this.tenant.runWithTenant(orgId, async (tx) => {
        const client = await createClientTx(tx, orgId, input);
        return { client, errors: [] as UserError[] };
      });
    } catch (e) {
      if (e instanceof ClientFieldError) {
        return errPayload(e.code, e.message, e.field ?? undefined);
      }
      throw e;
    }
  }

  async update(orgId: string, input: UpdateClientInput) {
    const problem = validateClientFields(input, 'update');
    if (problem) return errPayload(problem.code, problem.message, problem.field ?? undefined);

    try {
      return await this.tenant.runWithTenant(orgId, async (tx) => {
        const client = await updateClientTx(tx, orgId, input);
        return { client, errors: [] as UserError[] };
      });
    } catch (e) {
      if (e instanceof ClientFieldError) {
        return errPayload(e.code, e.message, e.field ?? undefined);
      }
      throw e;
    }
  }

  async softDelete(orgId: string, id: string) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.client.findFirst({
        where: { id, deletedAt: null },
      });
      if (!existing) return errPayload('NOT_FOUND', 'Cliente não encontrado.');

      const client = await tx.client.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      return { client, errors: [] as UserError[] };
    });
  }

  async restore(orgId: string, id: string) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const existing = await tx.client.findFirst({
        where: { id, deletedAt: { not: null } },
      });
      if (!existing) {
        return errPayload('NOT_FOUND', 'Cliente não encontrado ou já ativo.');
      }

      const client = await tx.client.update({
        where: { id },
        data: { deletedAt: null },
      });
      return { client, errors: [] as UserError[] };
    });
  }

  /**
   * Phase 2 stub per D-23/D-24.
   * Phase 3 will aggregate appointments + comandas into this query.
   * The resolver is gated by CLIENT_READ so the slot is available immediately.
   */
  async history(orgId: string, clientId: string, filters?: ClientHistoryFiltersInput) {
    return this.tenant.runWithTenant(orgId, (tx) => loadClientHistory(tx, clientId, filters ?? {}));
  }

  /** Situação da cliente: grupos de noiva, contratos, próximos atendimentos e números. */
  async overview(orgId: string, clientId: string) {
    const out = await this.tenant.runWithTenant(orgId, (tx) =>
      loadClientOverview(tx, orgId, clientId),
    );
    if (!out) throw new NotFoundException('Cliente não encontrada.');
    return out;
  }
}
