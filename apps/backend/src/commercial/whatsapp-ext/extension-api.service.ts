import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { isUuid, TenantContextService } from '../../database/tenant-context.service';
import type { TenantPrismaClient } from '../../database/types';
import { visibilityWhere, type CommercialViewer } from '../commercial-access';
import { eligibleAssigneeIds } from '../commercial-assignees';
import { isDealKind } from '../commercial-constants';
import { CommercialDealsService } from '../commercial-deals.service';
import type { CommercialUserError } from '../commercial-errors';
import { CommercialInteractionsService } from '../commercial-interactions.service';
import { CommercialLeadsService, findDuplicatesTx } from '../commercial-leads.service';
import { phoneKey } from '../commercial-phone';
import { CommercialRemindersService } from '../commercial-reminders.service';
import { CommercialStagesService } from '../commercial-stages.service';
import type { ExtensionCaller } from './extension-token.service';

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const opt = (v: unknown): string | null | undefined =>
  v === undefined ? undefined : v === null ? null : str(v) || null;

/** Nomes que o WhatsApp mostra no cabeçalho e não são de gente. */
const INVALID_NAMES = ['clique para mostrar', 'click to show', 'whatsapp'];

export function usableName(name: string): boolean {
  const low = name.trim().toLowerCase();
  return low.length >= 2 && !INVALID_NAMES.some((n) => low.includes(n));
}

/** Palavras do nome que servem para comparar (letras, 3+), sem acento e em minúsculas. */
function words(name: string, min: number): string[] {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ''))
    .filter((w) => w.length >= min);
}

/**
 * O contato do WhatsApp costuma ter apelidos ("Noiva Juliana Sabino 25/07"):
 * casa quando todas as palavras do lead estão no contato, ou o contrário (2+ palavras).
 */
export function namesMatch(waName: string, leadName: string): boolean {
  const wa = words(waName, 3);
  const crm = words(leadName, 3);
  if (wa.length === 0 || crm.length === 0) return false;
  const waSet = new Set(wa);
  const crmSet = new Set(crm);
  const crmInWa = crm.length >= 2 && crm.every((w) => waSet.has(w));
  const waInCrm = wa.length >= 2 && wa.every((w) => crmSet.has(w));
  return crmInWa || waInCrm;
}

/** Id vindo da extensão: UUID ou 422 (Prisma devolveria 500 num UUID malformado). */
function uuid(v: unknown, field: string): string {
  const s = str(v);
  if (!isUuid(s)) {
    throw new UnprocessableEntityException({ code: 'ID_INVALID', message: 'Identificador inválido.', field });
  }
  return s;
}

const uuidOrNull = (v: unknown, field: string): string | null => (str(v) ? uuid(v, field) : null);

function failOn(errors: CommercialUserError[] | undefined): void {
  const e = errors?.[0];
  if (e) throw new UnprocessableEntityException({ code: e.code, message: e.message, field: e.field });
}

function requireWrite(c: ExtensionCaller): void {
  if (!c.canWrite) {
    throw new ForbiddenException({
      code: 'READ_ONLY',
      message: 'Seu acesso ao Comercial é só de leitura.',
    });
  }
}

@Injectable()
export class CommercialExtensionApiService {
  constructor(
    private readonly tenant: TenantContextService,
    private readonly leads: CommercialLeadsService,
    private readonly deals: CommercialDealsService,
    private readonly stages: CommercialStagesService,
    private readonly interactions: CommercialInteractionsService,
    private readonly reminders: CommercialRemindersService,
  ) {}

  private leadVis(v: CommercialViewer) {
    return visibilityWhere(v).lead as Prisma.CommercialLeadWhereInput;
  }

  /** Lead visível pelo telefone (chave DDD + 8 dígitos) ou, sem telefone, pelo nome. */
  private async findLeadTx(
    tx: TenantPrismaClient,
    viewer: CommercialViewer,
    phone: string,
    name: string,
  ): Promise<{ id: string; matchedBy: 'phone' | 'name' } | null> {
    const vis = this.leadVis(viewer);
    if (phoneKey(phone)) {
      const dup = await findDuplicatesTx(tx, { phone });
      if (dup.leads.length > 0) {
        const visible = await tx.commercialLead.findMany({
          where: { id: { in: dup.leads.map((l) => l.id) }, ...vis },
          select: { id: true, deals: { where: { status: 'open', deletedAt: null }, select: { id: true } } },
          orderBy: { updatedAt: 'desc' },
        });
        // prefere o lead com negócio aberto
        const best = visible.find((l) => l.deals.length > 0) ?? visible[0];
        if (best) return { id: best.id, matchedBy: 'phone' };
      }
    }
    if (!usableName(name)) return null;
    const exact = await tx.commercialLead.findFirst({
      where: { fullName: { equals: name, mode: 'insensitive' }, ...vis },
      select: { id: true },
      orderBy: { updatedAt: 'desc' },
    });
    if (exact) return { id: exact.id, matchedBy: 'name' };
    const sig = words(name, 4).sort((a, b) => b.length - a.length).slice(0, 3);
    for (const w of sig) {
      const cands = await tx.commercialLead.findMany({
        where: { fullName: { contains: w, mode: 'insensitive' }, ...vis },
        select: { id: true, fullName: true },
        orderBy: { updatedAt: 'desc' },
        take: 20,
      });
      const hit = cands.find((c) => namesMatch(name, c.fullName));
      if (hit) return { id: hit.id, matchedBy: 'name' };
    }
    return null;
  }

  /** Tudo que o painel lateral mostra de um contato do WhatsApp. */
  async lookup(c: ExtensionCaller, q: { phone?: unknown; name?: unknown; dealId?: unknown; leadId?: unknown }) {
    const phone = str(q.phone).slice(0, 40);
    const name = str(q.name).slice(0, 160);
    const wantedLead = uuidOrNull(q.leadId, 'leadId') ?? '';
    if (!phone && !name && !wantedLead) {
      throw new BadRequestException({ code: 'QUERY_REQUIRED', message: 'Informe telefone ou nome.' });
    }
    const { orgId, viewer } = c;
    const me = { memberId: viewer.memberId, displayName: c.displayName, scopeAll: viewer.scopeAll, canWrite: c.canWrite };

    const base = await this.tenant.runWithTenant(orgId, async (tx) => {
      const match = wantedLead
        ? await tx.commercialLead
            .findFirst({ where: { id: wantedLead, ...this.leadVis(viewer) }, select: { id: true } })
            .then((l) => (l ? { id: l.id, matchedBy: 'phone' as const } : null))
        : await this.findLeadTx(tx, viewer, phone, name);
      if (!match) {
        const dup = phoneKey(phone) ? await findDuplicatesTx(tx, { phone }) : null;
        return { match: null, client: dup?.clients[0] ?? null } as const;
      }
      const lead = await tx.commercialLead.findFirstOrThrow({
        where: { id: match.id },
        select: { id: true, fullName: true, phone: true, email: true, source: true, clientId: true },
      });
      const vis = visibilityWhere(viewer);
      const interactions = await tx.commercialInteraction.findMany({
        where: { leadId: lead.id, ...(vis.interaction as Prisma.CommercialInteractionWhereInput) },
        include: { creator: { select: { displayName: true } } },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: 15,
      });
      const end = await this.endOfToday(tx, orgId);
      const reminders = await tx.commercialReminder.findMany({
        where: {
          leadId: lead.id,
          completedAt: null,
          dueAt: { lt: end },
          AND: [vis.reminder as Prisma.CommercialReminderWhereInput],
        },
        orderBy: { dueAt: 'asc' },
        take: 10,
        select: { id: true, title: true, dueAt: true, source: true, dealId: true },
      });
      const packages = await tx.package.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, price: true },
        orderBy: { name: 'asc' },
      });
      let assignees: { id: string; displayName: string }[] = [];
      if (viewer.scopeAll) {
        const ids = [...(await eligibleAssigneeIds(tx, orgId))];
        assignees = await tx.member.findMany({
          where: { id: { in: ids } },
          select: { id: true, displayName: true },
          orderBy: { displayName: 'asc' },
        });
      }
      return {
        match,
        lead,
        interactions: interactions.map((i) => ({
          id: i.id,
          type: i.type,
          notes: i.notes,
          occurredAt: i.occurredAt,
          dealId: i.dealId,
          author: i.creator?.displayName ?? null,
        })),
        reminders: reminders.map((r) => ({ ...r, overdue: r.dueAt.getTime() < Date.now() })),
        packages: packages.map((p) => ({ id: p.id, name: p.name, price: p.price.toFixed(2) })),
        assignees,
      };
    });

    if (!base.match) {
      return {
        found: false as const,
        me,
        client: base.client ? { id: base.client.id, fullName: base.client.fullName } : null,
      };
    }
    const allDeals = await this.deals.dealsOfLead(orgId, viewer, base.lead.id);
    const open = allDeals.filter((d) => d.status === 'open');
    const wantedDeal = uuidOrNull(q.dealId, 'dealId');
    const deal = open.find((d) => d.id === wantedDeal) ?? open[0] ?? null;
    const stages = (await this.stages.list(orgId, viewer)).filter((s) => s.kind === 'open');
    return {
      found: true as const,
      me,
      matchedBy: base.match.matchedBy,
      lead: base.lead,
      deal,
      openDeals: open.map((d) => ({ id: d.id, kind: d.kind, stageName: d.stage.name, eventDate: d.eventDate })),
      closedDeals: allDeals.filter((d) => d.status !== 'open').length,
      stages: stages.map((s) => ({ id: s.id, name: s.name, color: s.color })),
      interactions: base.interactions,
      reminders: base.reminders,
      packages: base.packages,
      assignees: base.assignees,
    };
  }

  private async endOfToday(tx: TenantPrismaClient, orgId: string): Promise<Date> {
    const org = await tx.organization.findUnique({ where: { id: orgId }, select: { timezone: true } });
    const tz = org?.timezone ?? 'America/Sao_Paulo';
    const rows = await tx.$queryRaw<{ end_of_day: Date }[]>`
      SELECT ((date_trunc('day', now() AT TIME ZONE ${tz}) + interval '1 day')
              AT TIME ZONE ${tz}) AS end_of_day`;
    return rows[0].end_of_day;
  }

  /** Cadastra o contato do WhatsApp: lead (origem WhatsApp) + negócio na 1ª etapa. */
  async createLead(c: ExtensionCaller, body: Record<string, unknown>) {
    requireWrite(c);
    const fullName = str(body.fullName);
    const phone = str(body.phone);
    const kind = str(body.kind) || 'noiva';
    if (!isDealKind(kind)) {
      throw new UnprocessableEntityException({ code: 'KIND_INVALID', message: 'Escolha noiva ou debutante.' });
    }
    const eventDate = str(body.eventDate) || null;
    // liga ao cliente do SGS com o mesmo telefone, como o formulário do site faz
    const clientId = phoneKey(phone)
      ? await this.tenant.runWithTenant(c.orgId, async (tx) => (await findDuplicatesTx(tx, { phone })).clients[0]?.id ?? null)
      : null;
    const lr = await this.leads.create(c.orgId, c.viewer, {
      fullName,
      phone: phone || null,
      source: 'whatsapp',
      clientId,
    });
    failOn(lr.errors);
    const leadId = lr.lead!.id;
    const dr = await this.deals.create(c.orgId, c.viewer, {
      leadId,
      kind,
      eventDate,
      source: 'whatsapp',
    });
    failOn(dr.errors);
    return { leadId, dealId: dr.deal?.id ?? null };
  }

  /** Salva o que mudou no negócio: dados, etapa e responsável (cada um pelo seu fluxo). */
  async updateDeal(c: ExtensionCaller, rawDealId: string, body: Record<string, unknown>) {
    requireWrite(c);
    const dealId = uuid(rawDealId, 'dealId');
    const current = await this.deals.get(c.orgId, c.viewer, dealId);
    if (!current) {
      throw new UnprocessableEntityException({ code: 'NOT_FOUND', message: 'Negócio não encontrado.' });
    }
    const eventDate = opt(body.eventDate);
    const packageId = body.packageId === undefined ? undefined : uuidOrNull(body.packageId, 'packageId');
    const discountAmount = opt(body.discountAmount);
    if (eventDate !== undefined || packageId !== undefined || discountAmount !== undefined) {
      const r = await this.deals.update(c.orgId, c.viewer, {
        id: dealId,
        ...(eventDate !== undefined ? { eventDate } : {}),
        ...(packageId !== undefined ? { packageId } : {}),
        ...(discountAmount !== undefined ? { discountAmount: discountAmount ?? '0' } : {}),
      });
      failOn(r.errors);
    }
    const stageId = uuidOrNull(body.stageId, 'stageId');
    if (stageId && stageId !== current.stage.id) {
      failOn((await this.deals.move(c.orgId, c.viewer, dealId, stageId)).errors);
    }
    const assignee =
      body.assigneeMemberId === undefined ? undefined : uuidOrNull(body.assigneeMemberId, 'assigneeMemberId');
    if (assignee !== undefined && c.viewer.scopeAll && assignee !== (current.assignee?.id ?? null)) {
      failOn((await this.deals.assign(c.orgId, c.viewer, dealId, assignee)).errors);
    }
    return { deal: await this.deals.get(c.orgId, c.viewer, dealId) };
  }

  async updatePhone(c: ExtensionCaller, leadId: string, body: Record<string, unknown>) {
    requireWrite(c);
    const r = await this.leads.update(c.orgId, c.viewer, { id: uuid(leadId, 'leadId'), phone: str(body.phone) || null });
    failOn(r.errors);
    return { ok: true };
  }

  async logInteraction(c: ExtensionCaller, body: Record<string, unknown>) {
    requireWrite(c);
    const r = await this.interactions.create(c.orgId, c.viewer, {
      leadId: uuid(body.leadId, 'leadId'),
      dealId: uuidOrNull(body.dealId, 'dealId'),
      type: str(body.type),
      notes: str(body.notes) || null,
    });
    failOn(r.errors);
    return { ok: true };
  }

  async completeReminder(c: ExtensionCaller, id: string) {
    requireWrite(c);
    const r = await this.reminders.complete(c.orgId, c.viewer, uuid(id, 'id'), true);
    failOn(r.errors);
    return { ok: true };
  }
}
