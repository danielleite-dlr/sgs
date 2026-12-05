import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  useAdminDeleteGroupMutation,
  useAdminGroupsQuery,
  useAdminModulesQuery,
  type AdminGroup,
} from '../api/admin-groups.api';
import { GroupFormDialog } from './GroupFormDialog';

/**
 * Fase 13 (D-12, D-14) — aba Grupos do /admin. Todos os admins veem a lista;
 * só o master cria, edita e exclui.
 */
export function AdminGroupsTab() {
  const isMaster = useAuthStore((s) => s.isPlatformMaster);
  const { data, loading, error } = useAdminGroupsQuery();
  const { data: modulesData } = useAdminModulesQuery();
  const [deleteGroup, { loading: deleting }] = useAdminDeleteGroupMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminGroup | null>(null);
  const [removing, setRemoving] = useState<AdminGroup | null>(null);

  const groups = data?.adminGroups ?? [];
  const modules = modulesData?.adminModules ?? [];

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(group: AdminGroup) {
    setEditing(group);
    setFormOpen(true);
  }

  async function onDelete() {
    if (!removing) return;
    try {
      const res = await deleteGroup({ variables: { groupId: removing.id } });
      const payload = res.data?.adminDeleteGroup;
      if (!payload?.deleted) {
        toast.error(payload?.errors[0]?.message ?? 'Não foi possível excluir o grupo.');
        return;
      }
      toast.success('Grupo excluído.');
    } catch {
      toast.error('Não foi possível excluir o grupo.');
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section aria-labelledby="admin-groups-title">
      <div className="mb-6 flex items-center justify-between">
        <h2 id="admin-groups-title" className="text-base font-semibold text-neutral-800">
          Grupos {groups.length > 0 && `(${groups.length})`}
        </h2>
        {isMaster && (
          <Button onClick={openCreate} disabled={modules.length === 0}>
            <Plus size={16} className="mr-2" aria-hidden="true" />
            Novo grupo
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertDescription>Não foi possível carregar os grupos: {error.message}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-neutral-500">
          <Loader2 size={20} className="mr-2 animate-spin" aria-hidden="true" />
          Carregando…
        </div>
      ) : (
        <div className="rounded-lg border border-neutral-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grupo</TableHead>
                <TableHead>Módulos</TableHead>
                <TableHead>Empresas</TableHead>
                {isMaster && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <TableRow key={g.id}>
                  <TableCell className="font-medium text-neutral-800">{g.name}</TableCell>
                  <TableCell>
                    {g.enabledModules.length} de {modules.length || 8}
                  </TableCell>
                  <TableCell>{g.orgCount}</TableCell>
                  {isMaster && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Editar ${g.name}`}
                          onClick={() => openEdit(g)}
                        >
                          <Pencil size={16} aria-hidden="true" />
                        </Button>
                        {g.orgCount === 0 && (
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Excluir ${g.name}`}
                            onClick={() => setRemoving(g)}
                          >
                            <Trash2 size={16} aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {isMaster && (
        <GroupFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          group={editing}
          modules={modules}
        />
      )}

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir grupo</AlertDialogTitle>
            <AlertDialogDescription>
              O grupo {removing?.name} não tem empresas e será excluído.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void onDelete()} disabled={deleting}>
              Excluir
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
