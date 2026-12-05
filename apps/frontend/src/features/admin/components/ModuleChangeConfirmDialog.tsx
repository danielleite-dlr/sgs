import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  useAdminModuleChangePreviewLazyQuery,
  type AdminModuleChangePreviewInput,
} from '../api/admin-groups.api';

interface Props {
  open: boolean;
  input: AdminModuleChangePreviewInput | null;
  onCancel: () => void;
  onConfirm: () => void;
  confirming?: boolean;
}

/**
 * Fase 13 (D-17, D-18): antes de gravar uma mudança de módulos, mostra quantas
 * empresas ela afeta (grupo) e o que fica oculto. Nada é apagado.
 */
export function ModuleChangeConfirmDialog({
  open,
  input,
  onCancel,
  onConfirm,
  confirming = false,
}: Props) {
  const [loadPreview, { data, loading, error }] = useAdminModuleChangePreviewLazyQuery();

  useEffect(() => {
    if (open && input) void loadPreview({ variables: { input } });
  }, [open, input, loadPreview]);

  const preview = data?.adminModuleChangePreview;
  const blocked = !!preview?.dependencyError;
  const count = preview?.affectedOrgCount ?? 0;

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <AlertDialogContent data-testid="module-change-confirm">
        <AlertDialogHeader>
          <AlertDialogTitle>Confirmar mudança de módulos</AlertDialogTitle>
          <AlertDialogDescription>
            Os dados dos módulos desligados ficam guardados e voltam ao religar.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {loading || (!preview && !error) ? (
          <div className="flex items-center py-4 text-sm text-neutral-500">
            <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />
            Calculando o impacto…
          </div>
        ) : error ? (
          <p className="text-sm text-error-600" role="alert">
            Não foi possível calcular o impacto: {error.message}
          </p>
        ) : preview ? (
          <div className="space-y-2 text-sm text-neutral-800">
            {input?.scope === 'GROUP' && (
              <p className="font-medium">
                Isto afeta {count} {count === 1 ? 'empresa' : 'empresas'}.
              </p>
            )}
            {preview.hidden.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {preview.hidden.map((h) => (
                  <li key={h.organizationId}>{h.message}</li>
                ))}
              </ul>
            )}
            {preview.hiddenMoreCount > 0 && (
              <p className="text-neutral-600">e outras {preview.hiddenMoreCount} empresas</p>
            )}
            {preview.dependencyError && (
              <p className="text-error-600" role="alert">
                {preview.dependencyError}
              </p>
            )}
          </div>
        ) : null}

        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancelar</AlertDialogCancel>
          <Button
            onClick={onConfirm}
            disabled={!preview || blocked || confirming}
            data-testid="module-change-confirm-ok"
          >
            {confirming && <Loader2 size={16} className="mr-2 animate-spin" aria-hidden="true" />}
            Confirmar
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
