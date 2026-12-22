import { adminPrisma } from './setup';
import {
  createPhase3World,
  destroyPhase3World,
  gqlAs,
  type Phase3World,
} from './helpers/phase3-fixtures';

/**
 * Quick 261222-cpg: pagamento de comissão à profissional.
 * "Já pago" soma pagamentos com paid_on no período; "em aberto" = ganho − pago.
 */

const TOTALS = `query($f: String!, $t: String!, $m: UUID) {
  commissionTotals(from: $f, to: $t, memberId: $m) {
    memberId memberName total paidTotal openTotal records
  }
}`;
const PAYMENTS = `query($f: String!, $t: String!, $m: UUID) {
  commissionPayments(from: $f, to: $t, memberId: $m) {
    id memberId memberName amount paidOn method note reversed reversesPaymentId createdByName
  }
}`;
const PAY = `mutation($i: RecordCommissionPaymentInput!) {
  recordCommissionPayment(input: $i) {
    payment { id memberId amount paidOn method note }
    errors { code message field }
  }
}`;
const REVERSE = `mutation($i: ReverseCommissionPaymentInput!) {
  reverseCommissionPayment(input: $i) {
    payment { id amount paidOn reversesPaymentId }
    errors { code message field }
  }
}`;
const SUMMARY = `query($f: String!, $t: String!) {
  financialSummary(from: $f, to: $t, granularity: "month") {
    receivedTotal commissionsPaidTotal
  }
}`;

describe('261222-cpg - pagamento de comissão à profissional', () => {
  let w: Phase3World;
  const from = '2026-12-01';
  const to = '2027-01-01';

  beforeAll(async () => {
    w = await createPhase3World('p8cpay');
  });
  afterAll(async () => {
    await destroyPhase3World(w);
  });
  afterEach(async () => {
    await adminPrisma.commissionPayment.deleteMany({ where: { organizationId: w.orgId } });
    await adminPrisma.commissionRecord.deleteMany({ where: { organizationId: w.orgId } });
    await adminPrisma.comanda.deleteMany({ where: { organizationId: w.orgId } });
  });

  const adm = () => gqlAs(w, w.tokens.admin);

  /** Comissão calculada direto na tabela: o cálculo em si é de outra suíte. */
  async function earn(memberId: string, amount: string, on = '2026-12-10') {
    // commission_records exige uma comanda (FK); comanda_item_id não tem FK
    const comanda = await adminPrisma.comanda.create({
      data: {
        organizationId: w.orgId,
        code: `CP-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        clientId: w.clientId,
        status: 'closed',
        total: amount,
        closedAt: new Date(`${on}T12:00:00-03:00`),
      },
      select: { id: true },
    });
    await adminPrisma.$executeRawUnsafe(
      `INSERT INTO commission_records
         (organization_id, comanda_id, comanda_item_id, member_id, kind, cycle,
          base_amount, charged_amount, rule_kind, rule_value, no_rule,
          rule_snapshot, calculated_amount, calculated_at)
       VALUES ($1::uuid, $2::uuid, gen_uuid_v7(), $3::uuid, 'accrual', 1,
               $4::numeric, $4::numeric, 'percentage', 100, false,
               '{}'::jsonb, $4::numeric, $5::timestamptz)`,
      w.orgId,
      comanda.id,
      memberId,
      amount,
      `${on}T12:00:00-03:00`,
    );
  }

  it('registra pagamento e a tela passa a mostrar pago e em aberto', async () => {
    await earn(w.members.proA, '800.00');

    const before = await adm()(TOTALS, { f: from, t: to, m: w.members.proA });
    expect(before.data.commissionTotals[0]).toMatchObject({
      total: '800.00',
      paidTotal: '0.00',
      openTotal: '800.00',
    });

    const paid = await adm()(PAY, {
      i: {
        memberId: w.members.proA,
        amount: '300.00',
        paidOn: '2026-12-20',
        method: 'pix',
        note: 'adiantamento',
      },
    });
    expect(paid.data.recordCommissionPayment.errors).toEqual([]);
    expect(paid.data.recordCommissionPayment.payment).toMatchObject({
      amount: '300.00',
      paidOn: '2026-12-20',
      method: 'pix',
      note: 'adiantamento',
    });

    const after = await adm()(TOTALS, { f: from, t: to, m: w.members.proA });
    expect(after.data.commissionTotals[0]).toMatchObject({
      total: '800.00',
      paidTotal: '300.00',
      openTotal: '500.00',
    });
  });

  it('estorno é linha negativa e devolve o valor ao em aberto', async () => {
    await earn(w.members.proA, '800.00');
    const paid = await adm()(PAY, {
      i: { memberId: w.members.proA, amount: '300.00', paidOn: '2026-12-20', method: 'pix' },
    });
    const id = paid.data.recordCommissionPayment.payment.id;

    const rev = await adm()(REVERSE, { i: { paymentId: id, note: 'valor errado' } });
    expect(rev.data.reverseCommissionPayment.errors).toEqual([]);
    expect(rev.data.reverseCommissionPayment.payment).toMatchObject({
      amount: '-300.00',
      paidOn: '2026-12-20',
      reversesPaymentId: id,
    });

    const totals = await adm()(TOTALS, { f: from, t: to, m: w.members.proA });
    expect(totals.data.commissionTotals[0]).toMatchObject({
      paidTotal: '0.00',
      openTotal: '800.00',
    });

    // o original aparece marcado como estornado, e o estorno como linha própria
    const list = await adm()(PAYMENTS, { f: from, t: to, m: w.members.proA });
    const rows = list.data.commissionPayments;
    expect(rows).toHaveLength(2);
    expect(rows.find((r: { id: string }) => r.id === id).reversed).toBe(true);

    // estornar duas vezes não passa
    const again = await adm()(REVERSE, { i: { paymentId: id } });
    expect(again.data.reverseCommissionPayment.errors[0]).toMatchObject({
      code: 'ALREADY_REVERSED',
    });
  });

  it('quem recebeu no período aparece mesmo sem ter comissão nele', async () => {
    // ganhou em novembro, recebeu em dezembro: o filtro é por data do pagamento
    await earn(w.members.proB, '500.00', '2026-11-10');
    await adm()(PAY, {
      i: { memberId: w.members.proB, amount: '500.00', paidOn: '2026-12-05', method: 'cash' },
    });

    const totals = await adm()(TOTALS, { f: from, t: to, m: w.members.proB });
    expect(totals.data.commissionTotals).toHaveLength(1);
    expect(totals.data.commissionTotals[0]).toMatchObject({
      total: '0.00',
      paidTotal: '500.00',
      // pagou-se o que rendeu antes: o período fecha negativo, e isso é visível
      openTotal: '-500.00',
    });
  });

  it('valor zero, negativo e forma inválida são recusados', async () => {
    for (const amount of ['0.00', '-10.00', 'abc']) {
      const r = await adm()(PAY, {
        i: { memberId: w.members.proA, amount, method: 'pix' },
      });
      expect(r.data.recordCommissionPayment.errors[0]).toMatchObject({
        code: 'AMOUNT_INVALID',
        field: 'amount',
      });
    }
    const bad = await adm()(PAY, {
      i: { memberId: w.members.proA, amount: '10.00', method: 'bitcoin' },
    });
    expect(bad.data.recordCommissionPayment.errors[0]).toMatchObject({
      code: 'METHOD_INVALID',
    });
    expect(await adminPrisma.commissionPayment.count({ where: { organizationId: w.orgId } })).toBe(0);
  });

  it('o pagamento é saída à parte: entra no total pago e não mexe no Recebido', async () => {
    const before = await adm()(SUMMARY, { f: from, t: to });
    const receivedBefore = before.data.financialSummary.receivedTotal;

    await adm()(PAY, {
      i: { memberId: w.members.proA, amount: '250.00', paidOn: '2026-12-15', method: 'transfer' },
    });

    const after = await adm()(SUMMARY, { f: from, t: to });
    expect(after.data.financialSummary.commissionsPaidTotal).toBe('250.00');
    expect(after.data.financialSummary.receivedTotal).toBe(receivedBefore);
  });

  it('a profissional não registra pagamento para si', async () => {
    const r = await gqlAs(w, w.tokens.proA)(PAY, {
      i: { memberId: w.members.proA, amount: '100.00', method: 'pix' },
    });
    expect(r.errors?.[0]).toBeDefined();
    expect(await adminPrisma.commissionPayment.count({ where: { organizationId: w.orgId } })).toBe(0);
  });

  it('a profissional só enxerga os próprios pagamentos', async () => {
    await adm()(PAY, {
      i: { memberId: w.members.proA, amount: '100.00', paidOn: '2026-12-11', method: 'pix' },
    });
    await adm()(PAY, {
      i: { memberId: w.members.proB, amount: '200.00', paidOn: '2026-12-11', method: 'pix' },
    });

    const mine = await gqlAs(w, w.tokens.proA)(PAYMENTS, { f: from, t: to, m: null });
    expect(mine.data.commissionPayments).toHaveLength(1);
    expect(mine.data.commissionPayments[0].memberId).toBe(w.members.proA);
  });
});
