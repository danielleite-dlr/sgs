import { adminPrisma, appPrisma } from './setup';
import { createPhase3World, destroyPhase3World, gqlAs, type Phase3World } from './helpers/phase3-fixtures';
import { deletePhase3Rows } from './helpers/phase3-cleanup';
import { ADD_ITEM, ADD_PAY, CLOSE, REMOVE_ITEM, REOPEN, createServiceRule, type Payload } from './helpers/phase3-comanda-flow';

// Fase 12.1 (D-01/D-02/D-03): desconto informado no cadastro do agendamento.

const VISIT = `mutation($i: CreateVisitInput!) {
  createVisit(input: $i) { comandaId appointments { id } errors { code message field } }
}`;
const CANCEL = `mutation($i: CancelAppointmentInput!) { cancelAppointment(input: $i) { errors { code message field } } }`;

type VisitResult = {
  comandaId: string | null;
  appointments: { id: string }[];
  errors: { code: string; message: string; field: string | null }[];
};
type Discount = { type: string; value: string; reason: string };

const PREFIX = 'p121v';

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}
function at(day: string, hh: number, mm = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day}T${p(hh + 3)}:${p(mm)}:00.000Z`;
}
const cents = (v: { toString(): string }) => Math.round(Number(v.toString()) * 100);
const money = (v: { toFixed(n: number): string }) => v.toFixed(2);

describe('Fase 12.1 - desconto no agendamento levado para a comanda', () => {
  let w: Phase3World;
  let dayOffset = 90;
  const nextDay = () => localDay(dayOffset++);

  beforeAll(async () => {
    w = await createPhase3World(PREFIX);
  });
  afterAll(async () => {
    await destroyPhase3World(w);
  });
  afterEach(async () => {
    await deletePhase3Rows(`SELECT id FROM organizations WHERE legal_name LIKE '${PREFIX}-%'`);
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM appointments WHERE organization_id = '${w.orgId}'::uuid`,
    );
    await adminPrisma.$executeRawUnsafe(
      `DELETE FROM member_access_overrides WHERE organization_id = '${w.orgId}'::uuid`,
    );
  });

  const setOverride = async (memberId: string, itemId: string, enabled: boolean) => {
    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO member_access_overrides (member_id, organization_id, item_id, enabled)
       VALUES ('${memberId}'::uuid, '${w.orgId}'::uuid, '${itemId}', ${enabled})
       ON CONFLICT (member_id, item_id)
       DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()`,
    );
  };

  /** Serviço R$100 (proA, hh:00-hh+1) e, se `withB`, R$50 (proB, logo depois). */
  const visit = async (
    day: string,
    opts: {
      token?: string;
      discount?: Discount | null;
      withB?: boolean;
      onlyB?: boolean;
      hh?: number;
      packageId?: string;
    } = {},
  ): Promise<VisitResult> => {
    const hh = opts.hh ?? 10;
    const itemA = {
      serviceId: w.serviceId,
      professionalId: w.members.proA,
      startsAt: at(day, hh),
      endsAt: at(day, hh + 1),
    };
    const itemB = {
      serviceId: w.serviceBId,
      professionalId: w.members.proB,
      startsAt: at(day, hh + 1),
      endsAt: at(day, hh + 1, 30),
    };
    const items = opts.onlyB ? [itemB] : opts.withB ? [itemA, itemB] : [itemA];
    const r = await gqlAs(w, opts.token ?? w.tokens.manager)(VISIT, {
      i: {
        clientId: w.clientId,
        items,
        ...(opts.packageId ? { packageId: opts.packageId } : {}),
        ...(opts.discount ? { discount: opts.discount } : {}),
      },
    });
    if (!r.data) throw new Error(JSON.stringify(r.errors));
    return r.data.createVisit as VisitResult;
  };

  const itemsOf = (comandaId: string) =>
    adminPrisma.comandaItem.findMany({
      where: { comandaId },
      // itens da mesma transação têm o mesmo created_at: ordena pelo preço cheio
      orderBy: [{ listUnitPrice: 'desc' }, { id: 'asc' }],
    });
  const comandaOf = (comandaId: string) =>
    adminPrisma.comanda.findUniqueOrThrow({ where: { id: comandaId } });
  const eventsOf = (comandaId: string) =>
    adminPrisma.comandaDiscountEvent.findMany({ where: { comandaId }, orderBy: { createdAt: 'asc' } });
  const apptsOn = (day: string) =>
    adminPrisma.appointment.count({
      where: {
        organizationId: w.orgId,
        clientId: w.clientId,
        startsAt: { gte: new Date(at(day, 0)), lt: new Date(at(day, 20)) },
      },
    });

  /** total do item = unit_price × qty − discount_amount; comandas.total = Σ total. */
  const assertInvariant = async (comandaId: string) => {
    const items = await itemsOf(comandaId);
    for (const i of items) {
      expect(cents(i.total)).toBe(cents(i.unitPrice) * i.quantity - cents(i.discountAmount));
      expect(cents(i.discountAmount)).toBeGreaterThanOrEqual(0);
    }
    const c = await comandaOf(comandaId);
    expect(cents(c.total)).toBe(items.reduce((a, i) => a + cents(i.total), 0));
    return { items, comanda: c };
  };

  it('10% rateado entre os dois serviços, com autor, motivo e evento granted', async () => {
    const r = await visit(nextDay(), {
      withB: true,
      discount: { type: 'percent', value: '10', reason: 'Cliente fiel' },
    });
    expect(r.errors).toEqual([]);
    const { items, comanda } = await assertInvariant(r.comandaId!);
    expect(items.map((i) => money(i.discountAmount))).toEqual(['10.00', '5.00']);
    expect(items.map((i) => money(i.total))).toEqual(['90.00', '45.00']);
    expect(items.map((i) => money(i.listUnitPrice))).toEqual(['100.00', '50.00']);
    expect(money(comanda.total)).toBe('135.00');
    expect(comanda.discountType).toBe('percent');
    expect(money(comanda.discountValue!)).toBe('10.00');
    expect(comanda.discountReason).toBe('Cliente fiel');
    expect(comanda.discountBy).toBe(w.members.manager);
    expect(comanda.discountAt).not.toBeNull();
    const events = await eventsOf(r.comandaId!);
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe('granted');
    expect(money(events[0].amount)).toBe('15.00');
    expect(events[0].actorMemberId).toBe(w.members.manager);
    expect(events[0].reason).toBe('Cliente fiel');
  });

  it('R$ 10,00 rateado proporcionalmente (resto no último)', async () => {
    const r = await visit(nextDay(), {
      withB: true,
      discount: { type: 'amount', value: '10.00', reason: 'Aniversário' },
    });
    expect(r.errors).toEqual([]);
    const { items, comanda } = await assertInvariant(r.comandaId!);
    const shares = items.map((i) => cents(i.discountAmount));
    expect(shares[0] + shares[1]).toBe(1000);
    expect([666, 667]).toContain(shares[0]);
    expect(money(comanda.total)).toBe('140.00');
  });

  it('pacote: desconto sobre o preço rateado do pacote, list_unit_price cheio', async () => {
    const r = await visit(nextDay(), {
      withB: true,
      packageId: w.packageId,
      discount: { type: 'amount', value: '13.50', reason: 'Promoção' },
    });
    expect(r.errors).toEqual([]);
    const { items, comanda } = await assertInvariant(r.comandaId!);
    expect(items.reduce((a, i) => a + cents(i.discountAmount), 0)).toBe(1350);
    expect(money(comanda.total)).toBe('121.50');
    expect(items.map((i) => money(i.listUnitPrice)).sort()).toEqual(['100.00', '50.00']);
  });

  it('D-03: só quem tem Conceder desconto (item ligado + permissão) consegue', async () => {
    const d: Discount = { type: 'percent', value: '10', reason: 'Cliente fiel' };

    const day1 = nextDay();
    const denied = await visit(day1, { token: w.tokens.attendant, discount: d });
    expect(denied.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    expect(denied.errors[0].field).toBe('discount');
    expect(denied.comandaId).toBeNull();
    expect(await apptsOn(day1)).toBe(0);

    await setOverride(w.members.attendant, 'conceder-desconto', true);
    const granted = await visit(nextDay(), { token: w.tokens.attendant, discount: d });
    expect(granted.errors).toEqual([]);
    expect((await comandaOf(granted.comandaId!)).discountBy).toBe(w.members.attendant);

    await setOverride(w.members.manager, 'conceder-desconto', false);
    const day3 = nextDay();
    const managerOff = await visit(day3, { token: w.tokens.manager, discount: d });
    expect(managerOff.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    expect(await apptsOn(day3)).toBe(0);

    const admin = await visit(nextDay(), { token: w.tokens.admin, discount: d });
    expect(admin.errors).toEqual([]);
  });

  it('validação desfaz tudo: acima do total, motivo curto, % acima de 100', async () => {
    const day = nextDay();
    const over = await visit(day, {
      withB: true,
      discount: { type: 'amount', value: '200.00', reason: 'Cliente fiel' },
    });
    expect(over.errors[0].code).toBe('DISCOUNT_EXCEEDS_TOTAL');
    expect(await apptsOn(day)).toBe(0);

    const short = await visit(day, {
      withB: true,
      discount: { type: 'amount', value: '10.00', reason: 'ok' },
    });
    expect(short.errors[0].code).toBe('DISCOUNT_REASON_REQUIRED');
    expect(await apptsOn(day)).toBe(0);

    const pct = await visit(day, {
      withB: true,
      discount: { type: 'percent', value: '101', reason: 'Cliente fiel' },
    });
    expect(pct.errors[0].code).toBe('DISCOUNT_INVALID_PERCENT');
    expect(await apptsOn(day)).toBe(0);
    expect(
      await adminPrisma.comanda.count({ where: { organizationId: w.orgId, clientId: w.clientId } }),
    ).toBe(0);
  });

  it('valor zero: visita criada sem desconto e sem evento', async () => {
    const r = await visit(nextDay(), {
      discount: { type: 'amount', value: '0', reason: '' },
    });
    expect(r.errors).toEqual([]);
    const { comanda, items } = await assertInvariant(r.comandaId!);
    expect(comanda.discountType).toBeNull();
    expect(money(comanda.total)).toBe('100.00');
    expect(money(items[0].discountAmount)).toBe('0.00');
    expect(await eventsOf(r.comandaId!)).toHaveLength(0);
  });

  it('D-02: comissão sobre o preço cheio, mantida ao reabrir e fechar de novo', async () => {
    const rule = await createServiceRule(w, w.serviceId, '40');
    try {
      const r = await visit(nextDay(), {
        discount: { type: 'percent', value: '10', reason: 'Cliente fiel' },
      });
      expect(r.errors).toEqual([]);
      const comandaId = r.comandaId!;
      const mgr = gqlAs(w, w.tokens.manager);
      const pay = (await mgr(ADD_PAY, { i: { comandaId, method: 'cash', amount: '90.00' } })).data
        .addComandaPayment as Payload;
      expect(pay.errors).toEqual([]);
      const closed = (await mgr(CLOSE, { id: comandaId })).data.closeComanda as Payload;
      expect(closed.errors).toEqual([]);

      const [item] = await itemsOf(comandaId);
      const accrual1 = await adminPrisma.commissionRecord.findFirstOrThrow({
        where: { comandaItemId: item.id, cycle: 1, kind: 'accrual' },
      });
      // base_amount = list_unit_price × qty (preço cheio)
      expect(money(accrual1.baseAmount)).toBe('100.00');
      expect(money(accrual1.calculatedAmount)).toBe('40.00');
      expect(money(accrual1.chargedAmount)).toBe('90.00');

      const reopened = (await mgr(REOPEN, { i: { id: comandaId, reason: 'Conferência do caixa' } })).data
        .reopenComanda as Payload;
      expect(reopened.errors).toEqual([]);
      await assertInvariant(comandaId);
      const again = (await mgr(CLOSE, { id: comandaId })).data.closeComanda as Payload;
      expect(again.errors).toEqual([]);

      const live = await adminPrisma.commissionRecord.findMany({
        where: { comandaItemId: item.id, kind: 'accrual', reversedBy: { none: {} } },
      });
      expect(live).toHaveLength(1);
      expect(live[0].cycle).toBe(2);
      expect(money(live[0].baseAmount)).toBe('100.00');
      expect(money(live[0].calculatedAmount)).toBe('40.00');
      const c = await comandaOf(comandaId);
      expect(money(c.total)).toBe('90.00');
    } finally {
      await adminPrisma.commissionRecord.deleteMany({ where: { organizationId: w.orgId } });
      await adminPrisma.commissionRule.delete({ where: { id: rule.id } });
    }
  });

  it('recálculos: cancelamento, serviço avulso e produto mantêm o invariante', async () => {
    const r = await visit(nextDay(), {
      withB: true,
      discount: { type: 'percent', value: '10', reason: 'Cliente fiel' },
    });
    expect(r.errors).toEqual([]);
    const comandaId = r.comandaId!;
    const mgr = gqlAs(w, w.tokens.manager);

    const itemB = (await itemsOf(comandaId)).find((i) => cents(i.listUnitPrice) === 5000)!;
    const cn = await mgr(CANCEL, { i: { id: itemB.appointmentId, reason: 'Desistiu' } });
    expect(cn.data.cancelAppointment.errors).toEqual([]);
    let s = await assertInvariant(comandaId);
    expect(s.items).toHaveLength(1);
    expect(money(s.items[0].discountAmount)).toBe('10.00');
    expect(money(s.comanda.total)).toBe('90.00');
    expect(s.comanda.status).toBe('open');

    const add = (extra: Record<string, unknown>) =>
      mgr(ADD_ITEM, { i: { comandaId, professionalId: w.members.proB, quantity: 1, ...extra } });
    const svc = (await add({ kind: 'service', serviceId: w.serviceBId })).data.addComandaItem as Payload;
    expect(svc.errors).toEqual([]);
    s = await assertInvariant(comandaId);
    const loose = s.items.find((i) => i.appointmentId === null && i.kind === 'service')!;
    expect(money(loose.discountAmount)).toBe('0.00');
    expect(money(loose.total)).toBe('50.00');
    expect(money(s.comanda.total)).toBe('140.00');

    const prod = (await add({ kind: 'product', productId: w.productId })).data.addComandaItem as Payload;
    expect(prod.errors).toEqual([]);
    s = await assertInvariant(comandaId);
    const product = s.items.find((i) => i.kind === 'product')!;
    expect(money(product.discountAmount)).toBe('0.00');
    expect(money(s.comanda.total)).toBe('175.00');

    const rm = (await mgr(REMOVE_ITEM, { c: comandaId, i: product.id })).data.removeComandaItem as Payload;
    expect(rm.errors).toEqual([]);
    s = await assertInvariant(comandaId);
    expect(money(s.comanda.total)).toBe('140.00');
    expect(s.items.reduce((a, i) => a + cents(i.discountAmount), 0)).toBe(1000);
  });

  it('PA-1: comanda reaproveitada com desconto recusa outro; sem desconto herda o %', async () => {
    const day = nextDay();
    const first = await visit(day, {
      discount: { type: 'percent', value: '10', reason: 'Cliente fiel' },
    });
    expect(first.errors).toEqual([]);

    const second = await visit(day, {
      onlyB: true,
      hh: 14,
      discount: { type: 'amount', value: '5.00', reason: 'Outro desconto' },
    });
    expect(second.errors[0].code).toBe('DISCOUNT_ALREADY_APPLIED');
    expect(second.errors[0].field).toBe('discount');

    const third = await visit(day, { onlyB: true, hh: 14 });
    expect(third.errors).toEqual([]);
    expect(third.comandaId).toBe(first.comandaId);
    const { items, comanda } = await assertInvariant(first.comandaId!);
    expect(items).toHaveLength(2);
    expect(items.map((i) => money(i.discountAmount))).toEqual(['10.00', '5.00']);
    expect(money(comanda.total)).toBe('135.00');
    expect(await eventsOf(first.comandaId!)).toHaveLength(1);
  });

  it('RLS e append-only em comanda_discount_events', async () => {
    const r = await visit(nextDay(), {
      discount: { type: 'percent', value: '10', reason: 'Cliente fiel' },
    });
    expect(r.errors).toEqual([]);

    const seenIn = (orgId: string) =>
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.current_organization', '${orgId}', true)`);
        const rows = await tx.$queryRawUnsafe<{ c: bigint }[]>(
          `SELECT count(*) AS c FROM comanda_discount_events WHERE comanda_id = '${r.comandaId}'::uuid`,
        );
        return Number(rows[0].c);
      });
    expect(await seenIn(w.orgId)).toBe(1);
    expect(await seenIn(w.otherOrgId)).toBe(0);

    const asApp = (sql: string) =>
      appPrisma.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SELECT set_config('app.current_organization', '${w.orgId}', true)`);
        await tx.$executeRawUnsafe(sql);
      });
    await expect(
      asApp(`UPDATE comanda_discount_events SET reason = 'x' WHERE comanda_id = '${r.comandaId}'::uuid`),
    ).rejects.toThrow(/permission denied/);
    await expect(
      asApp(`DELETE FROM comanda_discount_events WHERE comanda_id = '${r.comandaId}'::uuid`),
    ).rejects.toThrow(/permission denied/);
    expect(await seenIn(w.orgId)).toBe(1);
  });
});
