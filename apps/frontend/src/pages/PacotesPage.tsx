import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useMutation } from '@apollo/client';
import { CalendarClock, Package, Pencil, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { matchesSearch } from '@/lib/search-text';
import { ALL_AUDIENCES, matchesAudience } from '@/features/catalog/audience';
import { AudienceFilter } from '@/features/catalog/components/AudienceFilter';
import { AudienceBadge } from '@/features/catalog/components/AudienceBadge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { DataTableColumn } from '@/components/ui/data-table';
import { DataTable } from '@/components/ui/data-table';
import { EntityAvatar } from '@/components/ui/entity-avatar';
import { PackagePriceSummary } from '@/features/catalog/components/PackagePriceSummary';
import { PackageCostSummary } from '@/features/catalog/components/PackageCostSummary';
import { PacoteForm } from '@/features/catalog/components/PacoteForm';
import { PackageTimelineDialog } from '@/features/catalog/components/PackageTimelineDialog';
import type {
  PackageData} from '@/features/catalog/api/pacotes.api';
import {
  PackagesQuery,
  SoftDeletePackageMutation
} from '@/features/catalog/api/pacotes.api';

const fmt = (v: string | number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v));

export function PacotesPage() {
  const { t } = useTranslation();
  const { data, loading } = useQuery(PackagesQuery);
  const [softDelete] = useMutation(SoftDeletePackageMutation, {
    refetchQueries: [{ query: PackagesQuery }],
  });

  const [search, setSearch] = useState('');
  const [audience, setAudience] = useState<string>(ALL_AUDIENCES);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<PackageData | null>(null);
  const [timelineTarget, setTimelineTarget] = useState<PackageData | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PackageData | null>(null);

  useEffect(() => {
    document.title = t('pages.pacotes.tab');
  }, [t]);

  const packages: PackageData[] = useMemo(() => data?.packages ?? [], [data]);
  const rows = useMemo(
    () =>
      packages.filter(
        (p) => matchesSearch(p.name, search) && matchesAudience(p.audience, audience),
      ),
    [packages, search, audience],
  );
  const showSearchEmpty = !loading && packages.length > 0 && rows.length === 0;

  async function handleDelete(pkg: PackageData) {
    const res = await softDelete({ variables: { input: { id: pkg.id } } });
    const errors = (res.data as { softDeletePackage: { errors: Array<{ message: string }> } })?.softDeletePackage?.errors ?? [];
    if (errors.length) {
      toast.error(errors[0].message);
    } else {
      toast.success(`${pkg.name} desativado.`);
    }
    setDeleteTarget(null);
  }

  type PacoteColumnKey = 'name' | 'individual' | 'price' | 'profit' | 'items' | 'actions';
  // Lucro só chega para quem edita o catálogo (ADMIN/MANAGER)
  const showProfit = packages.some((p) => p.totalCost != null);

  const columns: DataTableColumn<PackageData, PacoteColumnKey>[] = [
    {
      key: 'name',
      header: t('catalog.pacote.table.name', 'Nome'),
      cell: (row) => (
        <div className="flex items-center gap-2">
          <EntityAvatar name={row.name} kind="package" />
          <span className="font-medium text-neutral-800">{row.name}</span>
          <AudienceBadge value={row.audience} testId={`pkg-audience-badge-${row.id}`} />
          {row.includesBridalAssistant && (
            <Badge variant="outline" data-testid="pkg-badge-bridal-assistant">
              {t('catalog.pacote.bridalAssistantBadge')}
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'individual',
      header: t('catalog.pacote.table.individual', 'Soma individual'),
      cell: (row) => (
        <span className="font-semibold text-neutral-800">{fmt(row.individualSum)}</span>
      ),
    },
    {
      key: 'price',
      header: t('catalog.pacote.table.package', 'Preço do pacote'),
      cell: (row) => (
        <PackagePriceSummary individualSum={row.individualSum} packagePrice={row.price} />
      ),
    },
    ...(showProfit
      ? [
          {
            key: 'profit' as const,
            header: 'Lucro',
            cell: (row: PackageData) => (
              <PackageCostSummary totalCost={row.totalCost ?? '0'} packagePrice={row.price} compact />
            ),
          },
        ]
      : []),
    {
      key: 'items',
      header: t('catalog.pacote.table.items', 'Serviços'),
      cell: (row) => (
        <span className="text-neutral-800">{row.services.length}</span>
      ),
    },
    {
      // Ícones diretos no lugar dos 3 pontinhos: uma ação, um clique.
      key: 'actions',
      header: t('catalog.pacote.table.actions', 'Ações'),
      className: 'whitespace-nowrap',
      cell: (row) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            title="Editar"
            aria-label={`Editar ${row.name}`}
            data-testid={`pkg-edit-${row.id}`}
            onClick={() => setEditTarget(row)}
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            title="Cronograma do dia"
            aria-label={`Cronograma do dia de ${row.name}`}
            data-testid={`pkg-timeline-${row.id}`}
            onClick={() => setTimelineTarget(row)}
          >
            <CalendarClock className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 text-error-500 hover:text-error-500"
            title="Desativar"
            aria-label={`Desativar ${row.name}`}
            data-testid={`pkg-delete-${row.id}`}
            onClick={() => setDeleteTarget(row)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const emptyState = (
    <div className="flex flex-col items-center gap-3 text-center">
      <Package className="h-12 w-12 text-neutral-500" />
      <p className="text-base font-semibold text-neutral-800">
        {t('catalog.pacote.empty.heading', 'Nenhum pacote ainda')}
      </p>
      <p className="text-sm text-neutral-500">
        {t('catalog.pacote.empty.body', 'Crie pacotes combinando serviços com desconto.')}
      </p>
      <Button onClick={() => setCreateOpen(true)}>
        {t('catalog.pacote.empty.cta', 'Novo pacote')}
      </Button>
    </div>
  );

  return (
    <>
      <PageHeader
        title={t('pages.pacotes.h1')}
        breadcrumbs={[
          { label: t('navigation.catalog') },
          { label: t('pages.pacotes.h1') },
        ]}
        cta={<Button onClick={() => setCreateOpen(true)}>{t('pages.pacotes.newCta')}</Button>}
      />

      {(loading || packages.length > 0) && (
        <div className="mb-md flex flex-col gap-sm md:flex-row md:items-center">
          <div className="relative w-full md:w-80">
            <Search
              aria-hidden
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar pacote por nome..."
              aria-label="Buscar pacotes"
              data-testid="pacote-search"
              className="pl-9"
            />
          </div>
          <AudienceFilter value={audience} onChange={setAudience} testId="pacote-audience-filter" />
        </div>
      )}

      {showSearchEmpty ? (
        <p className="text-sm text-neutral-600" data-testid="pacote-search-empty">
          {search.trim()
            ? `Nenhum pacote corresponde a "${search.trim()}".`
            : 'Nenhum pacote com esse público.'}
        </p>
      ) : (
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(r) => r.id}
          loading={loading}
          empty={emptyState}
        />
      )}

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Novo pacote</DialogTitle>
          </DialogHeader>
          <PacoteForm onClose={() => setCreateOpen(false)} />
        </DialogContent>
      </Dialog>

      {/* Edit dialog */}
      {editTarget && (
        <Dialog open={!!editTarget} onOpenChange={() => setEditTarget(null)}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Editar pacote</DialogTitle>
            </DialogHeader>
            <PacoteForm
              initial={{
                id: editTarget.id,
                name: editTarget.name,
                price: editTarget.price,
                depositKind: editTarget.depositKind ?? null,
                depositValue: editTarget.depositValue ?? null,
                contractDescription: editTarget.contractDescription ?? null,
                includesBridalAssistant: editTarget.includesBridalAssistant,
                audience: editTarget.audience ?? null,
                costItems: (editTarget.costItems ?? []).map((c) => ({
                  name: c.name,
                  cost: c.cost,
                })),
                services: editTarget.services.map((s) => ({
                  serviceId: s.serviceId,
                  quantity: s.quantity,
                  includesTrial: s.includesTrial,
                })),
              }}
              onClose={() => setEditTarget(null)}
            />
          </DialogContent>
        </Dialog>
      )}

      {/* Cronograma do dia (regras do pacote) */}
      {timelineTarget && (
        <PackageTimelineDialog
          pkg={timelineTarget}
          open
          onOpenChange={(v) => !v && setTimelineTarget(null)}
        />
      )}

      {/* Delete confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.name} ficará inativo e não aparecerá em novos agendamentos. O
              histórico e os relatórios serão preservados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-error-500 hover:bg-error-500/90"
              onClick={() => deleteTarget && handleDelete(deleteTarget)}
            >
              Desativar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
