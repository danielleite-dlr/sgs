import { useMemo, useState } from 'react';
import { Activity, CheckCircle2, ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import type { CommercialDeal } from '../../api/deals.api';
import { centsToDecimal, formatMoney } from '../../lib/commercial-labels';
import { PERIOD_OPTIONS, pipelineMetrics, type PipelinePeriod } from '../../lib/pipeline';
import { DateRangeInputs, PillGroup } from './PeriodChips';

/** Faixa de métricas do Pipeline (gestores): conversas, contratos fechados, em andamento. */
export function PipelineMetrics({ deals }: { deals: CommercialDeal[] }) {
  const [collapsed, setCollapsed] = useState(false);
  const [period, setPeriod] = useState<PipelinePeriod>('week');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const m = useMemo(() => pipelineMetrics(deals, period, from, to), [deals, period, from, to]);

  return (
    <section
      aria-label="Métricas do Pipeline"
      data-testid="pipeline-metrics"
      className="mb-md rounded-lg border border-neutral-200 bg-white px-md py-sm"
    >
      <div className="flex flex-wrap items-center gap-xs">
        <span className="mr-xs text-xs font-semibold text-neutral-600">Métricas —</span>
        {!collapsed && (
          <>
            <PillGroup
              label="Período das métricas"
              options={PERIOD_OPTIONS}
              value={period}
              onChange={(v) => v && setPeriod(v)}
            />
            {period === 'custom' && (
              <DateRangeInputs from={from} to={to} onFrom={setFrom} onTo={setTo} />
            )}
          </>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? 'Expandir métricas' : 'Recolher métricas'}
          aria-expanded={!collapsed}
          className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-50"
        >
          {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
        </button>
      </div>
      {!collapsed && (
        <dl className="mt-sm grid grid-cols-1 gap-sm sm:grid-cols-3 sm:divide-x sm:divide-neutral-200">
          <Metric
            icon={<TrendingUp className="h-4 w-4 text-primary-500" aria-hidden />}
            value={m.started}
            label="Conversas iniciadas"
          />
          <Metric
            icon={<CheckCircle2 className="h-4 w-4 text-success-600" aria-hidden />}
            value={m.won}
            extra={m.wonCents > 0 ? formatMoney(centsToDecimal(m.wonCents)) : undefined}
            label="Contratos fechados"
          />
          <Metric
            icon={<Activity className="h-4 w-4 text-warning-600" aria-hidden />}
            value={m.inProgress}
            label="Leads em andamento"
          />
        </dl>
      )}
    </section>
  );
}

function Metric({
  icon,
  value,
  label,
  extra,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
  extra?: string;
}) {
  return (
    <div className="flex items-center gap-sm sm:px-md sm:first:pl-0">
      {icon}
      <div>
        <dd className="text-xl font-bold text-neutral-900">
          {value}
          {extra && <span className="ml-xs text-xs font-semibold text-success-700">{extra}</span>}
        </dd>
        <dt className="text-xs text-neutral-600">{label}</dt>
      </div>
    </div>
  );
}
