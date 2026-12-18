import { useEffect } from 'react';
import { useLocation, useNavigate, useParams, Navigate } from 'react-router-dom';
import { useQuery } from '@apollo/client';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Pencil } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ClientByIdQuery, ClientOverviewQuery } from '@/features/clients/api/clients.api';
import type { ClientByIdResult, ClientOverviewResult } from '@/features/clients/api/clients.api';
import { ClientHistoryTab } from '@/features/clients/components/ClientHistoryTab';
import { ClientSituation } from '@/features/clients/components/ClientSituation';
import { useHasAccess, useModuleEnabled } from '@/features/access/access-hooks';
import { ClientClinicalTab } from '@/features/clinic/components/ClientClinicalTab';
import { formatCpf } from '@/features/clients/utils/cpf';
import { toDisplayName } from '@/lib/format-name';

export function ClienteDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // Veio da comanda, agenda ou grupo: o Voltar usa o histórico do navegador.
  const cameFromApp = (location.state as { voltar?: boolean } | null)?.voltar === true;
  const { id } = useParams<{ id: string }>();
  const { data, loading, error } = useQuery<ClientByIdResult>(ClientByIdQuery, {
    variables: { id },
    skip: !id,
  });

  // Mesmas variáveis da ClientSituation: o cache do Apollo compartilha o resultado.
  const { data: overview } = useQuery<ClientOverviewResult>(ClientOverviewQuery, {
    variables: { clientId: id },
    skip: !id,
    fetchPolicy: 'cache-and-network',
  });
  // Fase 13: sem Comanda e caixa, o histórico não mostra comandas abertas.
  const comandaOn = useModuleEnabled('comanda');
  const open = comandaOn ? (overview?.clientOverview.openComandas ?? []) : [];
  // Fase 14: a aba Prontuário pede o módulo ligado e o item concedido à pessoa.
  // Os dois hooks sempre rodam (nada de curto-circuito entre eles).
  const prontuarioOn = useModuleEnabled('prontuario');
  const prontuarioGranted = useHasAccess('prontuario');
  const showClinical = prontuarioOn && prontuarioGranted;

  useEffect(() => {
    if (data?.client?.fullName) {
      document.title = `${toDisplayName(data.client.fullName)} — Gestor Beauty`;
    }
  }, [data]);

  if (!id || error) return <Navigate to="/clientes" replace />;
  if (loading) {
    return (
      <div className="space-y-md">
        <Skeleton className="h-12 w-1/3" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (!data?.client) return <Navigate to="/clientes" replace />;

  const c = data.client;

  return (
    <>
      <PageHeader
        title={toDisplayName(c.fullName)}
        breadcrumbs={[
          { label: t('navigation.clientes'), to: '/clientes' },
          { label: toDisplayName(c.fullName) },
        ]}
        cta={
          <div className="flex items-center gap-xs">
            {cameFromApp && (
              <Button
                variant="outline"
                className="shrink-0"
                data-testid="cliente-voltar"
                onClick={() => navigate(-1)}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Voltar
              </Button>
            )}
            <Button
              variant="outline"
              className="shrink-0"
              onClick={() => navigate(`/clientes/${c.id}/editar`)}
            >
              <Pencil className="mr-2 h-4 w-4" />
              Editar
            </Button>
          </div>
        }
      />

      <ClientSituation clientId={c.id} />

      <Tabs defaultValue="data">
        <TabsList>
          <TabsTrigger value="data">{t('clients.tabs.data')}</TabsTrigger>
          <TabsTrigger value="history">{t('clients.tabs.history')}
            {open.length > 0 && ` (${open.length} ${open.length === 1 ? 'aberta' : 'abertas'})`}
          </TabsTrigger>
          {/* Fase 14: só com o módulo prontuario ligado e o item concedido. */}
          {showClinical ? (
            <TabsTrigger value="clinical">Prontuário</TabsTrigger>
          ) : null}
        </TabsList>

        {/* Dados tab */}
        <TabsContent value="data">
          <Card>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-md p-lg">
              <Field label={t('clients.form.fullName')} value={toDisplayName(c.fullName)} />
              <Field label={t('clients.form.phone')} value={c.phone ?? '—'} />
              <Field label={t('clients.form.email')} value={c.email ?? '—'} />
              <Field
                label={t('clients.form.cpf')}
                value={c.cpf ? formatCpf(c.cpf) : '—'}
              />
              <Field
                label={t('clients.form.birthDate')}
                value={
                  c.birthDate
                    ? new Date(c.birthDate).toLocaleDateString('pt-BR')
                    : '—'
                }
              />
              <Field
                label={t('clients.form.address')}
                value={c.address ?? '—'}
              />
              {/* Notes spans 2 columns on desktop (UI-SPEC §Client Detail) */}
              <Field
                label={t('clients.form.notes')}
                value={c.notes ?? '—'}
                className="md:col-span-2"
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* Histórico tab */}
        <TabsContent value="history">
          <ClientHistoryTab clientId={c.id} openComandas={open} />
        </TabsContent>

        {showClinical ? (
          <TabsContent value="clinical">
            <ClientClinicalTab clientId={c.id} />
          </TabsContent>
        ) : null}
      </Tabs>
    </>
  );
}

function Field({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="text-sm font-semibold text-neutral-500">{label}</div>
      <div className="text-base text-neutral-800">{value}</div>
    </div>
  );
}
