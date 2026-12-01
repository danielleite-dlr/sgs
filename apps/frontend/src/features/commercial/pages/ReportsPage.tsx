import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLazyQuery, useQuery } from '@apollo/client';
import { FileSpreadsheet, FileText, Filter, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  CommercialAssigneesQuery,
  CommercialStagesQuery,
  type CommercialMember,
  type CommercialStage,
} from '../api/leads.api';
import {
  CommercialReportQuery,
  ExportCommercialReportQuery,
  formatRate,
  type CommercialReport,
  type CommercialReportFilterInput,
} from '../api/reports.api';
import { DateRangeInputs, PillGroup } from '../components/pipeline/PeriodChips';
import {
  KIND_LABEL,
  SOURCE_OPTIONS,
  formatDateTime,
  formatMoney,
  sourceLabel,
  toCents,
  centsToDecimal,
} from '../lib/commercial-labels';
import { downloadBase64File } from '../lib/download-file';
import { PERIOD_OPTIONS, sortStages, type PipelinePeriod } from '../lib/pipeline';
import { periodToYmd } from '../lib/report-period';

const STATUS_OPTIONS = [
  { code: 'open', label: 'Em aberto' },
  { code: 'won', label: 'Ganho' },
  { code: 'lost', label: 'Perdido' },
] as const;
const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  open: { label: 'Em aberto', cls: 'bg-primary-50 text-primary-700' },
  won: { label: 'Ganho', cls: 'bg-success-50 text-success-700' },
  lost: { label: 'Perdido', cls: 'bg-error-50 text-error-700' },
};
const REASON_MESSAGE: Record<string, string> = {
  PERIOD_INVALID: 'Período inválido. Use datas válidas, com no máximo 366 dias.',
  STATUS_INVALID: 'Situação inválida.',
  KIND_INVALID: 'Tipo inválido.',
  SOURCE_INVALID: 'Origem inválida.',
  FORMAT_INVALID: 'Formato de exportação inválido.',
  SEARCH_TOO_LONG: 'Busca: até 100 caracteres.',
};

const CARD = 'rounded-lg border border-neutral-200 bg-white p-md';
const SELECT_CLASS =
  'min-h-[40px] rounded-md border border-neutral-200 bg-white px-sm text-sm text-neutral-800';
function errorMessage(err: unknown, fallback: string): string {
  const gql = (err as { graphQLErrors?: { extensions?: { reason?: string } }[] } | null)
    ?.graphQLErrors?.[0];
  const reason = gql?.extensions?.reason;
  return (reason && REASON_MESSAGE[reason]) || fallback;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={CARD}>
      <h2 className="mb-sm font-serif text-base font-bold text-neutral-800">{title}</h2>
      {children}
    </section>
  );
}

export function ReportsPage() {
  const [period, setPeriod] = useState<PipelinePeriod>('month');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [assignee, setAssignee] = useState('');
  const [stage, setStage] = useState('');
  const [status, setStatus] = useState<'' | 'open' | 'won' | 'lost'>('');
  const [kind, setKind] = useState('');
  const [source, setSource] = useState('');
  const [exporting, setExporting] = useState<'xlsx' | 'pdf' | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { from, to } = useMemo(
    () => periodToYmd(period, customFrom, customTo),
    [period, customFrom, customTo],
  );
  const filter: CommercialReportFilterInput = {
    from,
    to,
    assigneeMemberId: assignee || null,
    stageId: stage || null,
    status: status || null,
    kind: kind || null,
    source: source || null,
    search: search || null,
  };
  const active =
    !!search || !!assignee || !!stage || !!status || !!kind || !!source || period !== 'month';

  const { data, loading, error } = useQuery<{
    commercialReport: CommercialReport;
  }>(CommercialReportQuery, {
    variables: { filter },
    fetchPolicy: 'cache-and-network',
  });
  const stagesQ = useQuery<{ commercialStages: CommercialStage[] }>(CommercialStagesQuery);
  const assigneesQ = useQuery<{ commercialAssignees: CommercialMember[] }>(
    CommercialAssigneesQuery,
  );
  const [runExport] = useLazyQuery<{
    exportCommercialReport: {
      filename: string;
      mimeType: string;
      base64: string;
    };
  }>(ExportCommercialReportQuery, { fetchPolicy: 'no-cache' });

  const report = data?.commercialReport;
  const stageColor = new Map(
    (stagesQ.data?.commercialStages ?? []).map((s) => [s.name, s.color] as const),
  );
  const totalCents = (report?.rows ?? []).reduce(
    (acc, r) => acc + (toCents(r.finalAmount ?? '') ?? 0),
    0,
  );

  function clear() {
    setSearchInput('');
    setSearch('');
    setAssignee('');
    setStage('');
    setStatus('');
    setKind('');
    setSource('');
    setPeriod('month');
    setCustomFrom('');
    setCustomTo('');
  }

  async function doExport(format: 'xlsx' | 'pdf') {
    setExporting(format);
    try {
      const res = await runExport({ variables: { filter, format } });
      const file = res.data?.exportCommercialReport;
      if (res.error || !file) {
        toast.error(errorMessage(res.error, 'Não foi possível gerar o arquivo.'));
        return;
      }
      downloadBase64File(file.filename, file.mimeType, file.base64);
    } catch (e) {
      toast.error(errorMessage(e, 'Não foi possível gerar o arquivo.'));
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-md">
      <div>
        <h1 className="font-serif text-headline-lg text-neutral-800">Relatórios</h1>
        <p className="text-sm text-neutral-600">Filtre e exporte os dados do pipeline.</p>
      </div>

      <section className={cn(CARD, 'space-y-sm')} aria-label="Filtros">
        <h2 className="flex items-center gap-xs text-sm font-semibold text-neutral-800">
          <Filter className="h-4 w-4" aria-hidden />
          Filtros
        </h2>
        <div className="flex flex-wrap items-center gap-sm">
          <div className="relative min-w-[240px] flex-1">
            <Search
              aria-hidden
              className="absolute left-sm top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="search"
              aria-label="Buscar"
              maxLength={100}
              placeholder="Buscar por lead, telefone, responsável ou pacote..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="min-h-[40px] w-full rounded-md border border-neutral-200 pl-xl pr-sm text-sm"
            />
          </div>
          <select
            aria-label="Responsável"
            className={SELECT_CLASS}
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          >
            <option value="">Todos os responsáveis</option>
            {(assigneesQ.data?.commercialAssignees ?? []).map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
          <select
            aria-label="Etapa"
            className={SELECT_CLASS}
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">Todas as etapas</option>
            {sortStages(stagesQ.data?.commercialStages ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Tipo"
            className={SELECT_CLASS}
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="">Todos os tipos</option>
            {Object.entries(KIND_LABEL).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Origem"
            className={SELECT_CLASS}
            value={source}
            onChange={(e) => setSource(e.target.value)}
          >
            <option value="">Todas as origens</option>
            {SOURCE_OPTIONS.map((o) => (
              <option key={o.code} value={o.code}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-md">
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Status:</span>
            <PillGroup
              label="Status"
              allLabel="Todos"
              options={[...STATUS_OPTIONS]}
              value={status}
              onChange={setStatus}
            />
          </div>
          <div className="flex flex-wrap items-center gap-xs">
            <span className="text-xs font-semibold text-neutral-600">Período:</span>
            <PillGroup
              label="Período"
              options={PERIOD_OPTIONS}
              value={period}
              onChange={(v) => v && setPeriod(v)}
            />
            {period === 'custom' && (
              <DateRangeInputs
                from={customFrom}
                to={customTo}
                onFrom={setCustomFrom}
                onTo={setCustomTo}
              />
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-sm border-t border-neutral-200 pt-sm">
          {active && (
            <Button type="button" variant="outline" className="h-9 px-sm text-xs" onClick={clear}>
              <X className="mr-xs h-3.5 w-3.5" aria-hidden />
              Limpar
            </Button>
          )}
          <span className="text-xs text-neutral-500">
            Entraram no funil entre {from.split('-').reverse().join('/')} e{' '}
            {to.split('-').reverse().join('/')}
          </span>
          <div className="ml-auto flex items-center gap-xs">
            {report && (
              <span data-testid="report-count" className="text-sm text-neutral-600">
                {report.rows.length} resultado
                {report.rows.length !== 1 ? 's' : ''}
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              className="h-9 px-sm text-xs"
              aria-label="Exportar Excel"
              disabled={exporting !== null || !report?.rows.length}
              onClick={() => void doExport('xlsx')}
            >
              <FileSpreadsheet className="mr-xs h-4 w-4" aria-hidden />
              {exporting === 'xlsx' ? 'Gerando…' : 'XLSX'}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 px-sm text-xs"
              aria-label="Exportar PDF"
              disabled={exporting !== null || !report?.rows.length}
              onClick={() => void doExport('pdf')}
            >
              <FileText className="mr-xs h-4 w-4" aria-hidden />
              {exporting === 'pdf' ? 'Gerando…' : 'PDF'}
            </Button>
          </div>
        </div>
      </section>

      {error && (
        <p role="alert" className="text-sm text-error-700">
          {errorMessage(error, 'Não foi possível carregar o relatório.')}
        </p>
      )}
      {loading && !report && <Skeleton className="h-40 w-full" />}

      {report && (
        <>
          <div className="grid grid-cols-2 gap-sm md:grid-cols-4">
            <div className={CARD}>
              <p className="text-xs text-neutral-600">Negócios</p>
              <p className="text-lg font-bold tabular-nums">{report.totals.deals}</p>
              <p className="text-xs tabular-nums text-neutral-600">
                {report.totals.open} abertos · {report.totals.won} ganhos · {report.totals.lost}{' '}
                perdidos
              </p>
            </div>
            <div className={CARD}>
              <p className="text-xs text-neutral-600">Em negociação</p>
              <p className="text-lg font-bold tabular-nums">
                {formatMoney(report.totals.openAmount)}
              </p>
            </div>
            <div className={CARD}>
              <p className="text-xs text-neutral-600">Vendido</p>
              <p className="text-lg font-bold tabular-nums text-success-700">
                {formatMoney(report.totals.wonAmount)}
              </p>
            </div>
            <div className={CARD}>
              <p className="text-xs text-neutral-600">Conversão</p>
              <p className="text-lg font-bold tabular-nums">
                {formatRate(report.totals.conversionRate)}
              </p>
            </div>
          </div>

          {report.truncated && (
            <p role="status" className="text-sm text-warning-700">
              Mostrando 5.000 primeiros
            </p>
          )}
          {report.rows.length === 0 ? (
            <div className="flex flex-col items-center gap-xs rounded-lg border border-dashed border-neutral-200 bg-white py-2xl text-center">
              <Search className="h-8 w-8 text-neutral-300" aria-hidden />
              <p className="font-semibold text-neutral-700">Nenhum resultado encontrado</p>
              <p className="text-sm text-neutral-500">Tente ajustar os filtros.</p>
            </div>
          ) : (
            <section
              className="overflow-hidden rounded-lg border border-neutral-200 bg-white"
              aria-label="Negócios"
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[960px] text-sm">
                  <thead className="bg-neutral-50 text-left text-xs font-semibold uppercase tracking-wide text-neutral-500">
                    <tr>
                      <th className="px-md py-sm">Lead</th>
                      <th className="px-md py-sm">Telefone</th>
                      <th className="px-md py-sm">Responsável</th>
                      <th className="px-md py-sm">Etapa</th>
                      <th className="px-md py-sm">Status</th>
                      <th className="px-md py-sm">Pacote</th>
                      <th className="px-md py-sm text-right">Valor</th>
                      <th className="px-md py-sm">Entrou no funil</th>
                      <th className="px-md py-sm">Fechado em</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {report.rows.map((r) => {
                      const st = STATUS_STYLE[r.status] ?? {
                        label: r.status,
                        cls: 'bg-neutral-100',
                      };
                      const color = stageColor.get(r.stageName) ?? '#6B7280';
                      return (
                        <tr key={r.dealId}>
                          <td className="px-md py-sm">
                            <p className="font-semibold text-neutral-900">{r.leadName}</p>
                            <p className="text-xs text-neutral-500">
                              {KIND_LABEL[r.kind] ?? r.kind} · {sourceLabel(r.source)}
                            </p>
                          </td>
                          <td className="px-md py-sm text-neutral-700">{r.phone ?? '—'}</td>
                          <td className="px-md py-sm text-neutral-700">{r.assigneeName ?? '—'}</td>
                          <td className="px-md py-sm">
                            <span
                              className="rounded-full px-sm py-[1px] text-xs font-semibold"
                              style={{ backgroundColor: `${color}22`, color }}
                            >
                              {r.stageName}
                            </span>
                          </td>
                          <td className="px-md py-sm">
                            <span
                              className={cn(
                                'rounded-full px-sm py-[1px] text-xs font-semibold',
                                st.cls,
                              )}
                            >
                              {st.label}
                            </span>
                            {r.lostReasonLabel && (
                              <p className="mt-[2px] text-xs text-neutral-500">
                                {r.lostReasonLabel}
                              </p>
                            )}
                          </td>
                          <td className="px-md py-sm text-neutral-700">{r.packageName ?? '—'}</td>
                          <td className="px-md py-sm text-right tabular-nums">
                            {formatMoney(r.finalAmount)}
                          </td>
                          <td className="px-md py-sm tabular-nums text-neutral-700">
                            {formatDateTime(r.createdAt).slice(0, 10)}
                          </td>
                          <td className="px-md py-sm tabular-nums text-neutral-700">
                            {r.closedAt ? formatDateTime(r.closedAt).slice(0, 10) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="bg-neutral-50 text-sm font-semibold text-neutral-800">
                    <tr>
                      <td className="px-md py-sm" colSpan={6}>
                        {report.rows.length} negócio
                        {report.rows.length !== 1 ? 's' : ''}
                      </td>
                      <td className="px-md py-sm text-right tabular-nums">
                        Total: {formatMoney(centsToDecimal(totalCents))}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}

          <details className={cn(CARD, 'group')}>
            <summary className="cursor-pointer text-sm font-semibold text-neutral-800">
              Resumo por etapa, responsável, origem e motivos de perda
            </summary>
            <div className="mt-md">
              <div className="grid grid-cols-1 gap-md lg:grid-cols-2">
                <Section title="Por etapa">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-neutral-600">
                        <th className="py-xs font-semibold">Etapa</th>
                        <th className="py-xs text-right font-semibold">Negócios</th>
                        <th className="py-xs text-right font-semibold">Valor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.byStage.map((s) => (
                        <tr key={s.stageId} className="border-t border-neutral-200">
                          <td className="py-xs">{s.name}</td>
                          <td className="py-xs text-right tabular-nums">{s.count}</td>
                          <td className="py-xs text-right tabular-nums">{formatMoney(s.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Section>

                <Section title="Por responsável">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-neutral-600">
                        <th className="py-xs font-semibold">Responsável</th>
                        <th className="py-xs text-right font-semibold">Negócios</th>
                        <th className="py-xs text-right font-semibold">Ganhos</th>
                        <th className="py-xs text-right font-semibold">Perdidos</th>
                        <th className="py-xs text-right font-semibold">Vendido</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.byAssignee.map((a) => (
                        <tr key={a.memberId ?? 'none'} className="border-t border-neutral-200">
                          <td className="py-xs">{a.name}</td>
                          <td className="py-xs text-right tabular-nums">{a.deals}</td>
                          <td className="py-xs text-right tabular-nums">{a.won}</td>
                          <td className="py-xs text-right tabular-nums">{a.lost}</td>
                          <td className="py-xs text-right tabular-nums">
                            {formatMoney(a.wonAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Section>

                <Section title="Por origem">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-neutral-600">
                        <th className="py-xs font-semibold">Origem</th>
                        <th className="py-xs text-right font-semibold">Negócios</th>
                        <th className="py-xs text-right font-semibold">Ganhos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.bySource.map((s) => (
                        <tr key={s.source} className="border-t border-neutral-200">
                          <td className="py-xs">{s.label || sourceLabel(s.source)}</td>
                          <td className="py-xs text-right tabular-nums">{s.deals}</td>
                          <td className="py-xs text-right tabular-nums">{s.won}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Section>

                <Section title="Motivos de perda">
                  {report.lostReasons.length === 0 ? (
                    <p className="text-sm text-neutral-600">Nenhuma perda no período.</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-neutral-600">
                          <th className="py-xs font-semibold">Motivo</th>
                          <th className="py-xs text-right font-semibold">Negócios</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.lostReasons.map((r) => (
                          <tr key={r.code} className="border-t border-neutral-200">
                            <td className="py-xs">{r.label}</td>
                            <td className="py-xs text-right tabular-nums">{r.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </Section>
              </div>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
