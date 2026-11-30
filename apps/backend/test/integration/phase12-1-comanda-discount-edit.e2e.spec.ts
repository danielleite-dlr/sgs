import { adminPrisma } from './setup';
import { createPhase3World, destroyPhase3World, gqlAs, type Phase3World } from './helpers/phase3-fixtures';
import { deletePhase3Rows } from './helpers/phase3-cleanup';
import {
  ADD_PAY,
  CLOSE,
  COMANDA_FIELDS,
  REMOVE_DISCOUNT,
  REOPEN,
  SET_DISCOUNT,
  createServiceRule,
  range,
  type ComandaView,
  type Payload,
} from './helpers/phase3-comanda-flow';

// Fase 12.1 (D-04/D-05/D-06): alterar/remover o desconto na comanda, histórico,
// máscara da profissional e reflexo no financeiro.

const VISIT = `mutation($i: CreateVisitInput!) {
  createVisit(input: $i) { comandaId appointments { id } errors { code message field } }
}`;
const CANCEL = `mutation($i: CancelAppointmentInput!) { cancelAppointment(input: $i) { errors { code message field } } }`;
const GET = `query($id: UUID!) { comanda(id: $id) { ${COMANDA_FIELDS} } }`;
const SUMMARY = `query($f: String!, $t: String!, $g: String!) {
  financialSummary(from: $f, to: $t, granularity: $g) { billedTotal }
}`;
const FORECAST = `query($from: String!, $to: String!) {
  cashForecast(from: $from, to: $to) { items { kind direction amount refId } }
}`;

type VisitResult = {
  comandaId: string | null;
  appointments: { id: string }[];
  errors: { code: string; message: string; field: string | null }[];
};
type Discount = { type: string; value: string; reason: string };

const PREFIX = 'p121e';
const FIEL: Discount = { type: 'percent', value: '10', reason: 'Cliente fiel' };

function localDay(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d);
}
function at(day: string, hh: number, mm = 0): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${day}T${p(hh + 3)}:${p(mm)}:00.000Z`;
}
const cents = (v: string) => Math.round(Number(v) * 100);

describe('Fase 12.1 - alterar/remover desconto na comanda (D-04/D-05)', () => {
  let w: Phase3World;
  let names: Record<string, string>;
  let dayOffset = 300;
  const nextDay = () => localDay(dayOffset++);

  beforeAll(async () => {
    w = await createPhase3World(PREFIX);
    const members = await adminPrisma.member.findMany({
      where: { organizationId: w.orgId },
      select: { id: true, displayName: true },
    });
    names = Object.fromEntries(members.map((m) => [m.id, m.displayName]));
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

  /** Serviço R$100 (proA) e, se `withB`, R$50 (proB), criados pelo Gerente. */
  const visit = async (
    day: string,
    opts: { discount?: Discount | null; withB?: boolean } = {},
  ): Promise<VisitResult> => {
    const items = [
      {
        serviceId: w.serviceId,
        professionalId: w.members.proA,
        startsAt: at(day, 10),
        endsAt: at(day, 11),
      },
    ];
    if (opts.withB) {
      items.push({
        serviceId: w.serviceBId,
        professionalId: w.members.proB,
        startsAt: at(day, 11),
        endsAt: at(day, 11, 30),
      });
    }
    const r = await gqlAs(w, w.tokens.manager)(VISIT, {
      i: { clientId: w.clientId, items, ...(opts.discount ? { discount: opts.discount } : {}) },
    });
    if (!r.data) throw new Error(JSON.stringify(r.errors));
    const v = r.data.createVisit as VisitResult;
    expect(v.errors).toEqual([]);
    return v;
  };

  const get = async (token: string, id: string): Promise<ComandaView | null> => {
    const r = await gqlAs(w, token)(GET, { id });
    if (!r.data) throw new Error(JSON.stringify(r.errors));
    return r.data.comanda as ComandaView | null;
  };
  const setDiscount = async (token: string, comandaId: string, d: Discount): Promise<Payload> => {
    const r = await gqlAs(w, token)(SET_DISCOUNT, { i: { comandaId, ...d } });
    if (!r.data) throw new Error(JSON.stringify(r.errors));
    return r.data.setComandaDiscount as Payload;
  };
  const removeDiscount = async (token: string, comandaId: string, reason: string): Promise<Payload> => {
    const r = await gqlAs(w, token)(REMOVE_DISCOUNT, { i: { comandaId, reason } });
    if (!r.data) throw new Error(JSON.stringify(r.errors));
    return r.data.removeComandaDiscount as Payload;
  };
  const pay = async (comandaId: string, method: string, amount: string): Promise<Payload> =>
    (await gqlAs(w, w.tokens.manager)(ADD_PAY, { i: { comandaId, method, amount } })).data
      .addComandaPayment as Payload;
  const close = async (comandaId: string): Promise<Payload> =>
    (await gqlAs(w, w.tokens.manager)(CLOSE, { id: comandaId })).data.closeComanda as Payload;
  const eventCount = (comandaId: string) =>
    adminPrisma.comandaDiscountEvent.count({ where: { comandaId } });
  /** Itens ordenados pelo preço cheio (mesmo created_at na mesma transação). */
  const sortedItems = (c: ComandaView) =>
    [...c.items].sort((a, b) => cents(b.listUnitPrice!) - cents(a.listUnitPrice!));

  it('D-05: a comanda mostra subtotal, desconto, autor, data, motivo e histórico', async () => {
    const v = await visit(nextDay(), { withB: true, discount: FIEL });
    const c = (await get(w.tokens.manager, v.comandaId!))!;
    expect(c.subtotal).toBe('150.00');
    expect(c.total).toBe('135.00');
    expect(c.discount).toMatchObject({
      type: 'percent',
      value: '10.00',
      amount: '15.00',
      reason: 'Cliente fiel',
      grantedById: w.members.manager,
      grantedByName: names[w.members.manager],
    });
    expect(new Date(c.discount!.grantedAt).toISOString()).toBe(c.discount!.grantedAt);
    expect(c.discountHistory).toHaveLength(1);
    expect(c.discountHistory![0]).toMatchObject({
      action: 'granted',
      type: 'percent',
      value: '10.00',
      amount: '15.00',
      reason: 'Cliente fiel',
      actorId: w.members.manager,
      actorName: names[w.members.manager],
    });
    expect(sortedItems(c).map((i) => i.discountAmount)).toEqual(['10.00', '5.00']);
  });

  it('D-04: alterar e remover geram changed e removed, mais recente primeiro', async () => {
    const v = await visit(nextDay(), { withB: true, discount: FIEL });
    const id = v.comandaId!;

    const changed = await setDiscount(w.tokens.admin, id, {
      type: 'amount',
      value: '20.00',
      reason: 'Ajuste combinado',
    });
    expect(changed.errors).toEqual([]);
    let c = changed.comanda!;
    expect(c.total).toBe('130.00');
    expect(c.subtotal).toBe('150.00');
    expect(c.discount).toMatchObject({
      type: 'amount',
      value: '20.00',
      amount: '20.00',
      reason: 'Ajuste combinado',
      grantedById: w.members.admin,
      grantedByName: names[w.members.admin],
    });
    expect(c.discountHistory!.map((e) => e.action)).toEqual(['changed', 'granted']);
    expect(c.discountHistory![0]).toMatchObject({
      actorId: w.members.admin,
      actorName: names[w.members.admin],
      amount: '20.00',
      reason: 'Ajuste combinado',
    });
    expect(c.items.reduce((a, i) => a + cents(i.discountAmount!), 0)).toBe(2000);

    const removed = await removeDiscount(w.tokens.admin, id, 'Cliente pagou cheio');
    expect(removed.errors).toEqual([]);
    c = removed.comanda!;
    expect(c.discount).toBeNull();
    expect(c.total).toBe('150.00');
    expect(c.subtotal).toBe('150.00');
    expect(c.items.map((i) => i.discountAmount)).toEqual(['0.00', '0.00']);
    expect(c.discountHistory!.map((e) => e.action)).toEqual(['removed', 'changed', 'granted']);
    expect(c.discountHistory![0]).toMatchObject({
      amount: '0.00',
      type: null,
      value: null,
      reason: 'Cliente pagou cheio',
    });

    const row = await adminPrisma.comanda.findUniqueOrThrow({ where: { id } });
    expect(row.discountType).toBeNull();
    expect(row.discountBy).toBeNull();
  });

  it('D-04: conceder direto na comanda aberta sem desconto gera granted', async () => {
    const v = await visit(nextDay(), { withB: true });
    const r = await setDiscount(w.tokens.manager, v.comandaId!, FIEL);
    expect(r.errors).toEqual([]);
    expect(r.comanda!.total).toBe('135.00');
    expect(r.comanda!.discountHistory!.map((e) => e.action)).toEqual(['granted']);
  });

  it('validação: sem desconto para remover, motivo curto, valor zero', async () => {
    const v = await visit(nextDay(), { withB: true });
    const id = v.comandaId!;

    const none = await removeDiscount(w.tokens.manager, id, 'Sem motivo real');
    expect(none.errors[0].code).toBe('DISCOUNT_NOT_FOUND');
    expect(none.comanda).toBeNull();

    expect((await setDiscount(w.tokens.manager, id, FIEL)).errors).toEqual([]);
    const short = await removeDiscount(w.tokens.manager, id, 'ab');
    expect(short.errors[0].code).toBe('DISCOUNT_REASON_REQUIRED');
    expect(short.errors[0].field).toBe('discount.reason');
    const long = await removeDiscount(w.tokens.manager, id, 'x'.repeat(201));
    expect(long.errors[0].code).toBe('DISCOUNT_REASON_TOO_LONG');

    const zero = await setDiscount(w.tokens.manager, id, { type: 'amount', value: '0', reason: 'Zerar' });
    expect(zero.errors[0].code).toBe('DISCOUNT_ZERO');
    expect(zero.errors[0].field).toBe('discount.value');

    const over = await setDiscount(w.tokens.manager, id, {
      type: 'amount',
      value: '151.00',
      reason: 'Acima do total',
    });
    expect(over.errors[0].code).toBe('DISCOUNT_EXCEEDS_TOTAL');

    const c = (await get(w.tokens.manager, id))!;
    expect(c.total).toBe('135.00');
    expect(c.discountHistory).toHaveLength(1);
  });

  it('D-03/D-04: alterar e remover exigem Conceder desconto', async () => {
    const v = await visit(nextDay(), { withB: true, discount: FIEL });
    const id = v.comandaId!;
    const other: Discount = { type: 'percent', value: '20', reason: 'Mais desconto' };

    const deniedSet = await setDiscount(w.tokens.attendant, id, other);
    expect(deniedSet.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    expect(deniedSet.errors[0].field).toBe('discount');
    const deniedRemove = await removeDiscount(w.tokens.attendant, id, 'Tirar desconto');
    expect(deniedRemove.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    let c = (await get(w.tokens.manager, id))!;
    expect(c.total).toBe('135.00');
    expect(c.discountHistory).toHaveLength(1);

    await setOverride(w.members.attendant, 'conceder-desconto', true);
    const okSet = await setDiscount(w.tokens.attendant, id, other);
    expect(okSet.errors).toEqual([]);
    expect(okSet.comanda!.total).toBe('120.00');
    expect(okSet.comanda!.discount!.grantedById).toBe(w.members.attendant);

    await setOverride(w.members.manager, 'conceder-desconto', false);
    const managerOff = await removeDiscount(w.tokens.manager, id, 'Tirar desconto');
    expect(managerOff.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    const managerOffSet = await setDiscount(w.tokens.manager, id, FIEL);
    expect(managerOffSet.errors[0].code).toBe('DISCOUNT_FORBIDDEN');
    c = (await get(w.tokens.admin, id))!;
    expect(c.total).toBe('120.00');
    expect(c.discountHistory).toHaveLength(2);
  });

  it('comanda fechada não edita o desconto (COMANDA_NOT_OPEN)', async () => {
    const v = await visit(nextDay(), { discount: FIEL });
    const id = v.comandaId!;
    expect((await pay(id, 'cash', '90.00')).errors).toEqual([]);
    expect((await close(id)).errors).toEqual([]);

    const set = await setDiscount(w.tokens.manager, id, { type: 'percent', value: '20', reason: 'Depois' });
    expect(set.errors[0].code).toBe('COMANDA_NOT_OPEN');
    const rm = await removeDiscount(w.tokens.manager, id, 'Depois');
    expect(rm.errors[0].code).toBe('COMANDA_NOT_OPEN');
    expect(await eventCount(id)).toBe(1);
  });

  it('comanda cancelada (único agendamento cancelado) não edita o desconto', async () => {
    const v = await visit(nextDay(), { discount: FIEL });
    const id = v.comandaId!;
    const cn = await gqlAs(w, w.tokens.manager)(CANCEL, {
      i: { id: v.appointments[0].id, reason: 'Desistiu' },
    });
    expect(cn.data.cancelAppointment.errors).toEqual([]);
    const row = await adminPrisma.comanda.findUniqueOrThrow({ where: { id } });
    expect(row.status).toBe('cancelled');

    const set = await setDiscount(w.tokens.manager, id, { type: 'percent', value: '20', reason: 'Depois' });
    expect(set.errors[0].code).toBe('COMANDA_NOT_OPEN');
    const rm = await removeDiscount(w.tokens.manager, id, 'Depois');
    expect(rm.errors[0].code).toBe('COMANDA_NOT_OPEN');
  });

  it('Armadilha 4: aumentar o desconto abaixo do já pago em não-dinheiro recusa e nada muda', async () => {
    const v = await visit(nextDay(), { withB: true });
    const id = v.comandaId!;
    expect((await pay(id, 'pix', '150.00')).errors).toEqual([]);

    const below = await setDiscount(w.tokens.manager, id, FIEL);
    expect(below.errors[0].code).toBe('DISCOUNT_BELOW_PAID');
    expect(below.errors[0].field).toBe('discount.value');
    const c = (await get(w.tokens.manager, id))!;
    expect(c.total).toBe('150.00');
    expect(c.discount).toBeNull();
    expect(c.items.map((i) => i.discountAmount)).toEqual(['0.00', '0.00']);
    expect(await eventCount(id)).toBe(0);
  });

  it('Armadilha 4: com pagamento em dinheiro o desconto passa e vira troco', async () => {
    const v = await visit(nextDay(), { withB: true });
    const id = v.comandaId!;
    expect((await pay(id, 'cash', '150.00')).errors).toEqual([]);

    const ok = await setDiscount(w.tokens.manager, id, FIEL);
    expect(ok.errors).toEqual([]);
    expect(ok.comanda!.total).toBe('135.00');
    expect(ok.comanda!.change).toBe('15.00');
    expect(ok.comanda!.canClose).toBe(true);
  });

  it('Armadilha 6: a profissional não vê desconto nem histórico', async () => {
    const v = await visit(nextDay(), { withB: true, discount: FIEL });
    const id = v.comandaId!;
    const c = await get(w.tokens.proA, id);
    expect(c).not.toBeNull();
    expect(c!.discount).toBeNull();
    expect(c!.discountHistory).toEqual([]);
    expect(c!.total).toBe('135.00');

    const { from, to } = { from: localDay(-1), to: localDay(400) };
    const list = await gqlAs(w, w.tokens.proA)(
      `query($f: String!, $t: String!) { comandas(from: $f, to: $t) { id discount { reason } discountHistory { id } } }`,
      { f: from, t: to },
    );
    expect(list.errors).toBeUndefined();
    const mine = (list.data.comandas as { id: string; discount: unknown; discountHistory: unknown[] }[]).find(
      (x) => x.id === id,
    )!;
    expect(mine.discount).toBeNull();
    expect(mine.discountHistory).toEqual([]);

    const mgr = (await get(w.tokens.manager, id))!;
    expect(mgr.discount).not.toBeNull();
  });

  it('D-06: Faturado do financeiro soma o total líquido da comanda fechada', async () => {
    const { from, to } = range();
    const billed = async () => {
      const r = await gqlAs(w, w.tokens.admin)(SUMMARY, { f: from, t: to, g: 'day' });
      expect(r.errors).toBeUndefined();
      return cents(r.data.financialSummary.billedTotal as string);
    };
    const before = await billed();
    const v = await visit(nextDay(), { withB: true, discount: FIEL });
    expect((await pay(v.comandaId!, 'cash', '135.00')).errors).toEqual([]);
    expect((await close(v.comandaId!)).errors).toEqual([]);
    expect((await billed()) - before).toBe(13500);
  });

  it('D-06: previsão de caixa usa o total líquido dos agendamentos da comanda aberta', async () => {
    const day = nextDay();
    const v = await visit(day, { withB: true });
    const apptIds = new Set(v.appointments.map((a) => a.id));
    const forecastIn = async () => {
      const r = await gqlAs(w, w.tokens.admin)(FORECAST, { from: day, to: localDay(dayOffset) });
      expect(r.errors).toBeUndefined();
      const items = r.data.cashForecast.items as {
        kind: string;
        direction: string;
        amount: string;
        refId: string | null;
      }[];
      return items
        .filter((i) => i.kind === 'appointment' && i.direction === 'in' && apptIds.has(i.refId ?? ''))
        .reduce((a, i) => a + cents(i.amount), 0);
    };
    expect(await forecastIn()).toBe(15000);
    expect((await setDiscount(w.tokens.manager, v.comandaId!, FIEL)).errors).toEqual([]);
    expect(await forecastIn()).toBe(13500);
  });

  it('Armadilha 7: reabrir, alterar e fechar mantém a comissão sobre o preço cheio', async () => {
    const rule = await createServiceRule(w, w.serviceId, '40');
    try {
      const v = await visit(nextDay(), { discount: FIEL });
      const id = v.comandaId!;
      expect((await pay(id, 'cash', '90.00')).errors).toEqual([]);
      expect((await close(id)).errors).toEqual([]);

      const reopened = (await gqlAs(w, w.tokens.manager)(REOPEN, {
        i: { id, reason: 'Conferência do caixa' },
      })).data.reopenComanda as Payload;
      expect(reopened.errors).toEqual([]);

      const changed = await setDiscount(w.tokens.manager, id, {
        type: 'percent',
        value: '20',
        reason: 'Ajuste na reabertura',
      });
      expect(changed.errors).toEqual([]);
      expect(changed.comanda!.total).toBe('80.00');
      expect(changed.comanda!.change).toBe('10.00');

      const again = await close(id);
      expect(again.errors).toEqual([]);
      const [item] = await adminPrisma.comandaItem.findMany({ where: { comandaId: id } });
      const live = await adminPrisma.commissionRecord.findMany({
        where: { comandaItemId: item.id, kind: 'accrual', reversedBy: { none: {} } },
      });
      expect(live).toHaveLength(1);
      expect(live[0].cycle).toBe(2);
      expect(live[0].baseAmount.toFixed(2)).toBe('100.00');
      expect(live[0].calculatedAmount.toFixed(2)).toBe('40.00');
      expect(live[0].chargedAmount.toFixed(2)).toBe('80.00');
      expect(await eventCount(id)).toBe(2);
    } finally {
      await adminPrisma.commissionRecord.deleteMany({ where: { organizationId: w.orgId } });
      await adminPrisma.commissionRule.delete({ where: { id: rule.id } });
    }
  });
});
