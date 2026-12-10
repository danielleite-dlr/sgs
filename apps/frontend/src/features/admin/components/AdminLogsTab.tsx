import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, RefreshCw } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAdminClientsQuery } from '../api/admin.api';
import {
  useAdminActivityActionsQuery,
  useAdminActivityLogQuery,
  useAdminSystemLogQuery,
  type AdminActivityEntry,
  type AdminSystemEntry,
} from '../api/admin-logs.api';
import {
  PERIOD_LABELS,
  describeAction,
  describeKind,
  formatLogTime,
  isAuthSuccess,
  periodFrom,
  summarizeMetadata,
  type PeriodPreset,
} from '../lib/log-format';

const PAGE = 50;
const TODOS = 'todos';

/**
 * Quick 261209-log — aba Logs do /admin.
 *
 * Duas visões porque são duas perguntas diferentes: **Atividades** é o que a
 * equipe do salão fez (audit_log, por organização), **Sistema** é o que falhou e
 * quem entrou (platform_log, que pode não ter salão nenhum).
 */
export function AdminLogsTab() {
  return (
    <Tabs defaultValue="atividades">
      <TabsList className="mb-4" aria-label="Visões do log">
        <TabsTrigger value="atividades" data-testid="log-tab-atividades">
          Atividades
        </TabsTrigger>
        <TabsTrigger value="sistema" data-testid="log-tab-sistema">
          Sistema
        </TabsTrigger>
      </TabsList>
      <TabsContent value="atividades">
        <AtividadesView />
      </TabsContent>
      <TabsContent value="sistema">
        <SistemaView />
      </TabsContent>
    </Tabs>
  );
}

/** Filtros comuns às duas visões. */
function FiltroBase({
  salao,
  onSalao,
  periodo,
  onPeriodo,
  busca,
  onBusca,
  onRecarregar,
  recarregando,
  children,
}: {
  salao: string;
  onSalao: (v: string) => void;
  periodo: PeriodPreset;
  onPeriodo: (v: PeriodPreset) => void;
  busca: string;
  onBusca: (v: string) => void;
  onRecarregar: () => void;
  recarregando: boolean;
  children?: React.ReactNode;
}) {
  const { data } = useAdminClientsQuery();
  const saloes = data?.adminClients ?? [];
  return (
    <div className="mb-4 flex flex-wrap items-end gap-sm">
      <div>
        <Label className="text-xs text-neutral-600" htmlFor="log-salao">
          Salão
        </Label>
        <Select value={salao} onValueChange={onSalao}>
          <SelectTrigger id="log-salao" className="w-[220px]" data-testid="log-filtro-salao">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TODOS}>Todos os salões</SelectItem>
            {saloes.map((c) => (
              <SelectItem key={c.organizationId} value={c.organizationId}>
                {c.tradeName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label className="text-xs text-neutral-600" htmlFor="log-periodo">
          Período
        </Label>
        <Select value={periodo} onValueChange={(v) => onPeriodo(v as PeriodPreset)}>
          <SelectTrigger id="log-periodo" className="w-[130px]" data-testid="log-filtro-periodo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(PERIOD_LABELS) as PeriodPreset[]).map((p) => (
              <SelectItem key={p} value={p}>
                {PERIOD_LABELS[p]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {children}
      <div className="grow">
        <Label className="text-xs text-neutral-600" htmlFor="log-busca">
          Busca
        </Label>
        <Input
          id="log-busca"
          data-testid="log-filtro-busca"
          value={busca}
          placeholder="Procurar no log"
          onChange={(e) => onBusca(e.target.value)}
        />
      </div>
      <Button
        variant="outline"
        onClick={onRecarregar}
        disabled={recarregando}
        data-testid="log-recarregar"
      >
        {recarregando ? (
          <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />
        ) : (
          <RefreshCw size={16} className="mr-2" aria-hidden="true" />
        )}
        Atualizar
      </Button>
    </div>
  );
}

function Vazio({ texto }: { texto: string }) {
  return (
    <p className="rounded-md border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-600">
      {texto}
    </p>
  );
}

function Rodape({
  mostrando,
  total,
  onMais,
  carregando,
}: {
  mostrando: number;
  total: number;
  onMais: () => void;
  carregando: boolean;
}) {
  return (
    <div className="mt-4 flex items-center justify-between">
      <p className="text-sm text-neutral-600" data-testid="log-contagem">
        {mostrando} de {total}
      </p>
      {mostrando < total && (
        <Button
          variant="outline"
          onClick={onMais}
          disabled={carregando}
          data-testid="log-carregar-mais"
        >
          Carregar mais
        </Button>
      )}
    </div>
  );
}

/** Linha que abre para mostrar os detalhes crus (metadata, stack). */
function LinhaExpansivel({
  id,
  resumo,
  detalhe,
}: {
  id: string;
  resumo: React.ReactNode;
  detalhe: React.ReactNode;
}) {
  const [aberta, setAberta] = useState(false);
  return (
    <div className="border-b border-neutral-200 last:border-0">
      <button
        type="button"
        className="flex w-full items-start gap-sm px-sm py-sm text-left hover:bg-neutral-50"
        onClick={() => setAberta((v) => !v)}
        data-testid={`log-linha-${id}`}
        aria-expanded={aberta}
      >
        {aberta ? (
          <ChevronDown size={16} className="mt-1 shrink-0 text-neutral-500" aria-hidden="true" />
        ) : (
          <ChevronRight size={16} className="mt-1 shrink-0 text-neutral-500" aria-hidden="true" />
        )}
        <div className="min-w-0 grow">{resumo}</div>
      </button>
      {aberta && (
        <div className="px-sm pb-sm pl-[2rem]" data-testid={`log-detalhe-${id}`}>
          {detalhe}
        </div>
      )}
    </div>
  );
}

function AtividadesView() {
  const [salao, setSalao] = useState(TODOS);
  const [periodo, setPeriodo] = useState<PeriodPreset>('7d');
  const [acao, setAcao] = useState(TODOS);
  const [busca, setBusca] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const filter = useMemo(
    () => ({
      organizationId: salao === TODOS ? null : salao,
      from: periodFrom(periodo),
      action: acao === TODOS ? null : acao,
      search: busca.trim() === '' ? null : busca.trim(),
      limit,
    }),
    [salao, periodo, acao, busca, limit],
  );

  const { data, loading, error, refetch } = useAdminActivityLogQuery(filter);
  const { data: acoesData } = useAdminActivityActionsQuery();
  const page = data?.adminActivityLog;
  const entries = page?.entries ?? [];

  return (
    <section>
      <FiltroBase
        salao={salao}
        onSalao={(v) => {
          setSalao(v);
          setLimit(PAGE);
        }}
        periodo={periodo}
        onPeriodo={(v) => {
          setPeriodo(v);
          setLimit(PAGE);
        }}
        busca={busca}
        onBusca={(v) => {
          setBusca(v);
          setLimit(PAGE);
        }}
        onRecarregar={() => void refetch()}
        recarregando={loading}
      >
        <div>
          <Label className="text-xs text-neutral-600" htmlFor="log-acao">
            Ação
          </Label>
          <Select
            value={acao}
            onValueChange={(v) => {
              setAcao(v);
              setLimit(PAGE);
            }}
          >
            <SelectTrigger id="log-acao" className="w-[220px]" data-testid="log-filtro-acao">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Todas as ações</SelectItem>
              {(acoesData?.adminActivityActions ?? []).map((a) => (
                <SelectItem key={a} value={a}>
                  {describeAction(a)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </FiltroBase>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>Não foi possível carregar a atividade.</AlertDescription>
        </Alert>
      )}

      {!error && entries.length === 0 && !loading && (
        <Vazio texto="Nenhuma atividade no período escolhido." />
      )}

      {entries.length > 0 && (
        <div className="rounded-md border border-neutral-200" data-testid="log-atividades">
          {entries.map((e: AdminActivityEntry) => (
            <LinhaExpansivel
              key={e.id}
              id={e.id}
              resumo={
                <div className="flex flex-wrap items-baseline gap-x-sm gap-y-xs text-sm">
                  <span className="font-mono text-xs text-neutral-500">
                    {formatLogTime(e.createdAt)}
                  </span>
                  <span className="font-medium text-neutral-900">{describeAction(e.action)}</span>
                  <span className="text-neutral-600">{e.organizationName ?? 'sem salão'}</span>
                  {e.actorName && <span className="text-neutral-600">por {e.actorName}</span>}
                  {e.reason && (
                    <span className="truncate text-neutral-500">— {e.reason}</span>
                  )}
                </div>
              }
              detalhe={
                <dl className="grid grid-cols-[110px_1fr] gap-x-sm gap-y-xs text-sm">
                  <dt className="text-neutral-600">Entidade</dt>
                  <dd className="font-mono text-xs text-neutral-800">
                    {e.entityType} {e.entityId}
                  </dd>
                  <dt className="text-neutral-600">Código</dt>
                  <dd className="font-mono text-xs text-neutral-800">{e.action}</dd>
                  {summarizeMetadata(e.metadata) !== '' && (
                    <>
                      <dt className="text-neutral-600">Detalhes</dt>
                      <dd className="break-words font-mono text-xs text-neutral-800">
                        {summarizeMetadata(e.metadata)}
                      </dd>
                    </>
                  )}
                </dl>
              }
            />
          ))}
        </div>
      )}

      {page && (
        <Rodape
          mostrando={entries.length}
          total={page.total}
          onMais={() => setLimit((l) => l + PAGE)}
          carregando={loading}
        />
      )}
    </section>
  );
}

const KINDS = ['server_error', 'client_error', 'auth'] as const;

function SistemaView() {
  const [salao, setSalao] = useState(TODOS);
  const [periodo, setPeriodo] = useState<PeriodPreset>('7d');
  const [kind, setKind] = useState<string>(TODOS);
  const [busca, setBusca] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const filter = useMemo(
    () => ({
      organizationId: salao === TODOS ? null : salao,
      from: periodFrom(periodo),
      kind: kind === TODOS ? null : kind,
      search: busca.trim() === '' ? null : busca.trim(),
      limit,
    }),
    [salao, periodo, kind, busca, limit],
  );

  const { data, loading, error, refetch } = useAdminSystemLogQuery(filter);
  const page = data?.adminSystemLog;
  const entries = page?.entries ?? [];

  return (
    <section>
      <FiltroBase
        salao={salao}
        onSalao={(v) => {
          setSalao(v);
          setLimit(PAGE);
        }}
        periodo={periodo}
        onPeriodo={(v) => {
          setPeriodo(v);
          setLimit(PAGE);
        }}
        busca={busca}
        onBusca={(v) => {
          setBusca(v);
          setLimit(PAGE);
        }}
        onRecarregar={() => void refetch()}
        recarregando={loading}
      >
        <div>
          <Label className="text-xs text-neutral-600" htmlFor="log-tipo">
            Tipo
          </Label>
          <Select
            value={kind}
            onValueChange={(v) => {
              setKind(v);
              setLimit(PAGE);
            }}
          >
            <SelectTrigger id="log-tipo" className="w-[180px]" data-testid="log-filtro-tipo">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS}>Tudo</SelectItem>
              {KINDS.map((k) => (
                <SelectItem key={k} value={k}>
                  {describeKind(k)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </FiltroBase>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>Não foi possível carregar o log do sistema.</AlertDescription>
        </Alert>
      )}

      {!error && entries.length === 0 && !loading && (
        <Vazio texto="Nada registrado no período escolhido — nenhum erro é uma boa notícia." />
      )}

      {entries.length > 0 && (
        <div className="rounded-md border border-neutral-200" data-testid="log-sistema">
          {entries.map((e: AdminSystemEntry) => (
            <LinhaExpansivel
              key={e.id}
              id={e.id}
              resumo={
                <div className="flex flex-wrap items-baseline gap-x-sm gap-y-xs text-sm">
                  <span className="font-mono text-xs text-neutral-500">
                    {formatLogTime(e.createdAt)}
                  </span>
                  <Badge
                    variant={
                      e.kind === 'auth'
                        ? isAuthSuccess(e.code)
                          ? 'secondary'
                          : 'outline'
                        : 'destructive'
                    }
                  >
                    {describeKind(e.kind)}
                  </Badge>
                  <span className="min-w-0 grow truncate font-medium text-neutral-900">
                    {e.message}
                  </span>
                  {e.organizationName && (
                    <span className="text-neutral-600">{e.organizationName}</span>
                  )}
                  {e.actorEmail && <span className="text-neutral-600">{e.actorEmail}</span>}
                </div>
              }
              detalhe={
                <dl className="grid grid-cols-[110px_1fr] gap-x-sm gap-y-xs text-sm">
                  <dt className="text-neutral-600">Código</dt>
                  <dd className="font-mono text-xs text-neutral-800">{e.code ?? '—'}</dd>
                  <dt className="text-neutral-600">Operação</dt>
                  <dd className="font-mono text-xs text-neutral-800">{e.operation ?? '—'}</dd>
                  {e.url && (
                    <>
                      <dt className="text-neutral-600">Endereço</dt>
                      <dd className="break-all font-mono text-xs text-neutral-800">{e.url}</dd>
                    </>
                  )}
                  {summarizeMetadata(e.metadata) !== '' && (
                    <>
                      <dt className="text-neutral-600">Detalhes</dt>
                      <dd className="break-words font-mono text-xs text-neutral-800">
                        {summarizeMetadata(e.metadata)}
                      </dd>
                    </>
                  )}
                  {e.stack && (
                    <>
                      <dt className="text-neutral-600">Stack</dt>
                      <dd>
                        <pre className="max-h-64 overflow-auto rounded bg-neutral-50 p-sm font-mono text-xs text-neutral-800">
                          {e.stack}
                        </pre>
                      </dd>
                    </>
                  )}
                </dl>
              }
            />
          ))}
        </div>
      )}

      {page && (
        <Rodape
          mostrando={entries.length}
          total={page.total}
          onMais={() => setLimit((l) => l + PAGE)}
          carregando={loading}
        />
      )}
    </section>
  );
}
