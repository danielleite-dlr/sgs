import { useEffect, useState } from 'react';
import { useMutation } from '@apollo/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FIELD_LABEL_CLASS } from '@/lib/field-classes';
import { CreateClientMutation } from '@/features/clients/api/clients.api';
import { maskBrPhone } from '@/features/identity/member-validation';

const ERROR_CLASS = 'text-[12px] leading-4 font-semibold text-error-600';

export interface CreatedClient {
  id: string;
  fullName: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Texto já digitado na busca, aproveitado como nome. */
  initialName?: string;
  onCreated: (client: CreatedClient) => void;
}

/**
 * Cadastro rápido de cliente de dentro das telas da clínica: evita sair do
 * prontuário ou da ficha só para criar quem chegou agora. Pede o mínimo que o
 * backend exige (nome + telefone ou e-mail); o resto se completa na ficha da
 * cliente depois.
 */
export function NewClientDialog({ open, onOpenChange, initialName, onCreated }: Props) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setFullName(initialName ?? '');
      setPhone('');
      setEmail('');
      setFieldError({});
    }
  }, [open, initialName]);

  const [createClient, { loading }] = useMutation(CreateClientMutation);

  const submit = async () => {
    const name = fullName.trim();
    const errors: Record<string, string> = {};
    if (name.length < 2) errors.fullName = 'Digite o nome completo da cliente.';
    if (!phone.trim() && !email.trim()) {
      errors.phone = 'Informe pelo menos um telefone ou e-mail.';
    }
    if (Object.keys(errors).length > 0) {
      setFieldError(errors);
      return;
    }

    try {
      const { data } = await createClient({
        variables: {
          input: {
            fullName: name,
            phone: phone.trim() || null,
            email: email.trim() || null,
          },
        },
      });
      const payload = data?.createClient;
      const userErrors: { code: string; message: string; field?: string | null }[] =
        payload?.errors ?? [];
      if (userErrors.length > 0) {
        const byField: Record<string, string> = {};
        for (const e of userErrors) byField[e.field || 'fullName'] = e.message;
        setFieldError(byField);
        return;
      }
      const client = payload?.client;
      if (!client) {
        toast.error('Não foi possível cadastrar a cliente.');
        return;
      }
      toast.success(`Cliente ${client.fullName} cadastrada.`);
      onCreated({ id: client.id, fullName: client.fullName });
      onOpenChange(false);
    } catch {
      toast.error('Não foi possível cadastrar a cliente.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]" data-testid="new-client-dialog">
        <DialogHeader>
          <DialogTitle>Nova cliente</DialogTitle>
          <DialogDescription>
            Cadastro rápido. Os outros dados podem ser completados depois na ficha da
            cliente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1">
            <Label className={FIELD_LABEL_CLASS} htmlFor="new-client-name">
              Nome completo
            </Label>
            <Input
              id="new-client-name"
              data-testid="new-client-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoFocus
            />
            {fieldError.fullName ? (
              <p className={ERROR_CLASS}>{fieldError.fullName}</p>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className={FIELD_LABEL_CLASS} htmlFor="new-client-phone">
                Telefone
              </Label>
              <Input
                id="new-client-phone"
                data-testid="new-client-phone"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(maskBrPhone(e.target.value))}
              />
              {fieldError.phone ? (
                <p className={ERROR_CLASS}>{fieldError.phone}</p>
              ) : null}
            </div>
            <div className="space-y-1">
              <Label className={FIELD_LABEL_CLASS} htmlFor="new-client-email">
                E-mail
              </Label>
              <Input
                id="new-client-email"
                data-testid="new-client-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {fieldError.email ? (
                <p className={ERROR_CLASS}>{fieldError.email}</p>
              ) : null}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={loading} data-testid="new-client-save">
            {loading ? 'Salvando…' : 'Cadastrar cliente'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
