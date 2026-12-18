import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useTranslation } from 'react-i18next';
import { KeyRound, MoreHorizontal, Pencil, Power, Search, Trash2, UserPlus } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Input } from '@/components/ui/input';
import { matchesNameOrPhone } from '@/lib/search-text';
import { DataTable } from '@/components/ui/data-table';
import type { DataTableColumn } from '@/components/ui/data-table';
import { EntityAvatar } from '@/components/ui/entity-avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  canInviteMembers,
  canManageMembers,
} from '@/features/identity/team-permissions';
import { CreateMemberDialog } from '@/features/identity/components/CreateMemberDialog';
import { ResetMemberPasswordDialog } from '@/features/identity/components/ResetMemberPasswordDialog';
import { MemberEditDialog } from '@/features/identity/components/MemberEditDialog';
import { DeactivateMemberDialog } from '@/features/identity/components/DeactivateMemberDialog';
import { ConfirmByNameDialog } from '@/components/ui/confirm-by-name-dialog';
import { isAssistantRole } from '@/features/identity/assistant-role';
import { useModuleEnabled } from '@/features/access/access-hooks';
import { maskBrPhone } from '@/features/identity/member-validation';
import {
  AllMembersQuery,
  DeleteMemberPermanentlyMutation,
  ReactivateMemberMutation,
} from '@/features/catalog/api/members.api';
import type {
  AdminMemberData,
  AllMembersResult,
  DeleteMemberPermanentlyResult,
  ReactivateMemberResult,
} from '@/features/catalog/api/members.api';

/** Formata E.164 brasileiro (+5511987654321) como (11) 98765-4321. */
function formatPhone(phone: string | null | undefined): string {
  return phone ? maskBrPhone(phone) : '—';
}

function roleLabel(t: (key: string) => string, roleName: string): string {
  return t(`team.roles.${roleName}`);
}

/** Até 3 chips de categoria; o resto vira "+N" para a linha não crescer. */
const MAX_CATEGORY_CHIPS = 3;

function CategoryChips({ member }: { member: AdminMemberData }) {
  if (member.categories.length === 0 || isAssistantRole(member.roleName)) return <>—</>;
  const shown = member.categories.slice(0, MAX_CATEGORY_CHIPS);
  const rest = member.categories.slice(MAX_CATEGORY_CHIPS);
  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((c) => (
        <Badge key={c.id} variant="outline">
          {c.name}
        </Badge>
      ))}
      {rest.length > 0 && (
        <Badge
          variant="outline"
          title={rest.map((c) => c.name).join(', ')}
          data-testid={`member-categories-more-${member.id}`}
        >
          +{rest.length}
        </Badge>
      )}
    </div>
  );
}

export function ProfissionaisPage() {
  const { t } = useTranslation();
  // Fase 13: sem Eventos e noivas, os selos de noiva e de fixa somem da lista.
  const eventosOn = useModuleEnabled('eventos');
  const roleName = useAuthStore((s) => s.roleName);
  const currentMemberId = useAuthStore((s) => s.memberId);
  const canInvite = canInviteMembers(roleName);
  const canManage = canManageMembers(roleName);
  const [createOpen, setCreateOpen] = useState(false);
  const [resettingMember, setResettingMember] = useState<AdminMemberData | null>(null);
  const [editingMember, setEditingMember] = useState<AdminMemberData | null>(null);
  const [deactivatingMember, setDeactivatingMember] = useState<AdminMemberData | null>(null);
  const [deletingMember, setDeletingMember] = useState<AdminMemberData | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    document.title = t('pages.profissionais.tab');
  }, [t]);

  const { data, loading } = useQuery<AllMembersResult>(AllMembersQuery);

  const allMembers = useMemo(() => data?.allMembers ?? [], [data]);
  const [search, setSearch] = useState('');
  const members = useMemo(
    () =>
      allMembers.filter((m) => matchesNameOrPhone([m.displayName, m.email], [m.phone], search)),
    [allMembers, search],
  );

  const [reactivateMember] = useMutation<ReactivateMemberResult>(
    ReactivateMemberMutation,
    {
      update(cache, _result, { variables }) {
        cache.evict({ fieldName: 'allMembers' });
        cache.evict({ fieldName: 'members' });
        if (variables?.id) {
          cache.evict({
            id: cache.identify({ __typename: 'Member', id: variables.id as string }),
          });
        }
        cache.gc();
      },
    },
  );

  async function handleReactivate(member: AdminMemberData) {
    const res = await reactivateMember({ variables: { id: member.id } });
    const errors = res.data?.reactivateMember.errors ?? [];
    if (errors.length) {
      toast.error(errors[0].message);
      return;
    }
    toast.success(
      t('team.toasts.memberReactivated', { name: member.displayName }),
    );
  }

  const [deleteMemberPermanently, { loading: deleting }] =
    useMutation<DeleteMemberPermanentlyResult>(DeleteMemberPermanentlyMutation, {
      refetchQueries: ['AllMembers', 'Members'],
      awaitRefetchQueries: true,
    });

  function closeDelete() {
    setDeletingMember(null);
    setDeleteError(null);
  }

  async function handleDeletePermanently() {
    if (!deletingMember) return;
    const res = await deleteMemberPermanently({ variables: { id: deletingMember.id } });
    const payload = res.data?.deleteMemberPermanently;
    if (!payload) return;
    if (payload.errors.length) {
      setDeleteError(payload.errors[0].message);
      return;
    }
    toast.success(t('team.toasts.memberDeleted', { name: deletingMember.displayName }));
    closeDelete();
  }

  const showEmpty = !loading && allMembers.length === 0;
  const showSearchEmpty = !loading && allMembers.length > 0 && members.length === 0;

  return (
    <>
      <PageHeader
        title={t('pages.profissionais.h1')}
        cta={
          canInvite ? (
            <Button onClick={() => setCreateOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              {t('pages.profissionais.newCta')}
            </Button>
          ) : undefined
        }
      />

      {!showEmpty && (
        <div className="mb-md flex items-center">
          <div className="relative w-full md:w-80">
            <Search
              aria-hidden
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500"
            />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('team.search.placeholder')}
              aria-label={t('team.search.label')}
              data-testid="member-search"
              className="pl-9"
            />
          </div>
        </div>
      )}

      {showSearchEmpty ? (
        <p className="text-sm text-neutral-600" data-testid="member-search-empty">
          {t('team.search.noResults', { term: search.trim() })}
        </p>
      ) : showEmpty ? (
        <div className="flex flex-col items-center justify-center py-2xl text-center space-y-md">
          <UserPlus className="h-12 w-12 text-neutral-500" />
          <h2 className="text-base font-semibold">{t('team.empty.heading')}</h2>
          <p className="text-sm text-neutral-500 max-w-md">
            {t('team.empty.body')}
          </p>
          {canInvite && (
            <Button onClick={() => setCreateOpen(true)}>
              {t('team.empty.cta')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <DataTable<AdminMemberData>
            rowKey={(r) => r.id}
            loading={loading}
            rows={members}
            columns={[
              {
                // Nome e e-mail na mesma coluna: libera largura para o telefone,
                // que antes quebrava em duas linhas.
                key: 'name',
                header: t('team.table.name'),
                className: 'min-w-[260px]',
                cell: (r) => (
                  <div className="flex min-w-0 items-center gap-2">
                    <EntityAvatar name={r.displayName} kind="client" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold">{r.displayName}</span>
                        {r.isProfessional && (
                          <Badge variant="secondary">
                            {t('team.badge.professional')}
                          </Badge>
                        )}
                        {eventosOn && r.isBridalAssistant && (
                          <Badge variant="outline" data-testid="badge-bridal-assistant">
                            {t('team.table.bridalAssistantBadge')}
                          </Badge>
                        )}
                        {eventosOn && r.isFixed && (
                          <Badge variant="outline" data-testid={`member-fixed-badge-${r.id}`}>
                            {t('team.table.fixedBadge')}
                          </Badge>
                        )}
                        {eventosOn && r.servesBridal && (
                          <Badge
                            variant="outline"
                            data-testid={`member-serves-bridal-badge-${r.id}`}
                          >
                            {t('team.table.servesBridalBadge')}
                          </Badge>
                        )}
                      </div>
                      <span
                        className="block truncate text-xs text-neutral-500"
                        title={r.email}
                        data-testid={`member-email-${r.id}`}
                      >
                        {r.email}
                      </span>
                    </div>
                  </div>
                ),
              },
              {
                key: 'phone',
                header: t('team.table.phone'),
                // nowrap: (11) 90000-0099 em uma linha só
                className: 'whitespace-nowrap',
                cell: (r) => formatPhone(r.phone),
              },
              {
                key: 'role',
                header: t('team.table.role'),
                className: 'whitespace-nowrap',
                cell: (r) => roleLabel(t, r.roleName),
              },
              {
                key: 'categories',
                header: t('team.table.categories'),
                cell: (r) => <CategoryChips member={r} />,
              },
              {
                key: 'status',
                header: t('team.table.status'),
                className: 'whitespace-nowrap',
                cell: (r) => (
                  <Badge variant={r.status === 'active' ? 'success' : 'outline'}>
                    {t(`team.status.${r.status}`)}
                  </Badge>
                ),
              },
              ...(canManage
                ? [
                  {
                    key: 'actions',
                    header: t('team.table.actions'),
                    // fixa à direita: alcançável em 390 px sem rolar a tabela larga
                    className: 'sticky right-0 bg-background',
                    // modal={false}: o menu fecha ao selecionar e o dialog (modal) assume o
                    // bloqueio da pagina. Com o menu modal, abrir um dialog a partir dele
                    // podia deixar body { pointer-events: none } preso.
                    cell: (r) => (
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                          <Button variant="ghost" size="icon" aria-label={t('team.table.actions')}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenuItem
                            onSelect={() => setEditingMember(r)}
                          >
                            <Pencil className="mr-2 h-4 w-4" />
                            {t('team.actions.edit')}
                          </DropdownMenuItem>
                          {!isAssistantRole(r.roleName) && (
                            <DropdownMenuItem
                              onSelect={() => setResettingMember(r)}
                            >
                              <KeyRound className="mr-2 h-4 w-4" />
                              {t('team.actions.resetPassword')}
                            </DropdownMenuItem>
                          )}
                          {r.status === 'active' ? (
                            <DropdownMenuItem
                              onSelect={() => setDeactivatingMember(r)}
                              className="text-error-500"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              {t('team.actions.deactivate')}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onSelect={() => handleReactivate(r)}>
                              <Power className="mr-2 h-4 w-4" />
                              {t('team.actions.reactivate')}
                            </DropdownMenuItem>
                          )}
                          {r.id !== currentMemberId && (
                            <DropdownMenuItem
                              onSelect={() => setDeletingMember(r)}
                              className="text-destructive"
                              data-testid="member-delete-permanent"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              {t('team.actions.deletePermanent')}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ),
                  } satisfies DataTableColumn<AdminMemberData>,
                  ]
                : []),
            ]}
          />

        </>
      )}

      {canInvite && (
        <CreateMemberDialog
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          callerRoleName={roleName}
        />
      )}
      {canManage && resettingMember && (
        <ResetMemberPasswordDialog
          member={resettingMember}
          open
          onClose={() => setResettingMember(null)}
        />
      )}
      {canManage && editingMember && (
        <MemberEditDialog
          member={editingMember}
          open
          onClose={() => setEditingMember(null)}
        />
      )}
      {canManage && deactivatingMember && (
        <DeactivateMemberDialog
          member={deactivatingMember}
          open
          onClose={() => setDeactivatingMember(null)}
        />
      )}
      {canManage && deletingMember && (
        <ConfirmByNameDialog
          open
          onOpenChange={(o) => {
            if (!o) closeDelete();
          }}
          title={t('team.deletePermanent.title', { name: deletingMember.displayName })}
          description={
            <>
              <p className="font-semibold text-error-500">
                {t('team.deletePermanent.irreversible')}
              </p>
              <p>{t('team.deletePermanent.body', { name: deletingMember.displayName })}</p>
            </>
          }
          expectedName={deletingMember.displayName}
          confirmLabel={t('team.deletePermanent.confirmAction')}
          loading={deleting}
          error={deleteError}
          onConfirm={() => void handleDeletePermanently()}
        />
      )}
    </>
  );
}
