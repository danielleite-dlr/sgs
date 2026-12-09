import type { ModuleId } from '../authz/modules/module-catalog';

export type HiddenMetric =
  | 'contracts'
  | 'bridal_groups'
  | 'comandas_abertas'
  | 'comandas'
  | 'cash_movements'
  | 'fixed_expenses'
  | 'client_credit_movements'
  | 'commission_records'
  | 'commission_rules'
  | 'products'
  | 'packages'
  | 'commercial_leads'
  | 'commercial_deals'
  | 'clinical_records'
  | 'anamnesis_responses'
  | 'anamnesis_forms';

/** Ordem da frase (contratos primeiro, como no exemplo do D-18). */
export const HIDDEN_METRICS: readonly {
  metric: HiddenMetric;
  module: ModuleId;
  one: string;
  many: string;
}[] = [
  {
    metric: 'contracts',
    module: 'contratos',
    one: 'contrato',
    many: 'contratos',
  },
  {
    metric: 'bridal_groups',
    module: 'eventos',
    one: 'grupo de noivas',
    many: 'grupos de noivas',
  },
  { metric: 'comandas', module: 'comanda', one: 'comanda', many: 'comandas' },
  {
    metric: 'comandas_abertas',
    module: 'comanda',
    one: 'comanda aberta',
    many: 'comandas abertas',
  },
  {
    metric: 'cash_movements',
    module: 'financeiro',
    one: 'lançamento de caixa',
    many: 'lançamentos de caixa',
  },
  {
    metric: 'fixed_expenses',
    module: 'financeiro',
    one: 'despesa fixa',
    many: 'despesas fixas',
  },
  {
    metric: 'client_credit_movements',
    module: 'financeiro',
    one: 'movimento de crédito de cliente',
    many: 'movimentos de crédito de cliente',
  },
  {
    metric: 'commission_records',
    module: 'comissoes',
    one: 'comissão calculada',
    many: 'comissões calculadas',
  },
  {
    metric: 'commission_rules',
    module: 'comissoes',
    one: 'regra de comissão',
    many: 'regras de comissão',
  },
  { metric: 'products', module: 'produtos', one: 'produto', many: 'produtos' },
  { metric: 'packages', module: 'pacotes', one: 'pacote', many: 'pacotes' },
  {
    metric: 'commercial_leads',
    module: 'comercial',
    one: 'lead',
    many: 'leads',
  },
  {
    metric: 'commercial_deals',
    module: 'comercial',
    one: 'negócio',
    many: 'negócios',
  },
  {
    metric: 'clinical_records',
    module: 'prontuario',
    one: 'registro de prontuário',
    many: 'registros de prontuário',
  },
  {
    metric: 'anamnesis_responses',
    module: 'anamnese',
    one: 'ficha de anamnese',
    many: 'fichas de anamnese',
  },
  {
    metric: 'anamnesis_forms',
    module: 'anamnese',
    one: 'modelo de anamnese',
    many: 'modelos de anamnese',
  },
];

/** Métricas de dado que ficam ocultas quando os módulos dados são desligados. */
export function metricsFor(modules: readonly ModuleId[]): HiddenMetric[] {
  const set = new Set<ModuleId>(modules);
  return HIDDEN_METRICS.filter((m) => set.has(m.module)).map((m) => m.metric);
}

function joinPt(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}

/** D-18: frase do que fica oculto. null quando não há nada a ocultar. */
export function hiddenDataMessage(
  tradeName: string,
  counts: Partial<Record<HiddenMetric, number>>,
): string | null {
  const parts: string[] = [];
  for (const m of HIDDEN_METRICS) {
    const n = counts[m.metric] ?? 0;
    if (n > 0) parts.push(`${n} ${n === 1 ? m.one : m.many}`);
  }
  if (parts.length === 0) return null;
  return `A ${tradeName} tem ${joinPt(parts)}. Ficam ocultos, nada é apagado. Ao religar, volta tudo.`;
}
