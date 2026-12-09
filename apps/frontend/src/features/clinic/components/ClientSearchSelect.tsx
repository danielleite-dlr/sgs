import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { ClientsListQuery } from '@/features/clients/api/clients.api';
import { useHasPermission } from '@/features/operations/operations-permissions';
import { toDisplayName } from '@/lib/format-name';
import { NewClientDialog, type CreatedClient } from './NewClientDialog';

interface ClientRow {
  id: string;
  fullName: string;
}

interface Props {
  id?: string;
  testId?: string;
  value: string;
  onChange: (clientId: string) => void;
  disabled?: boolean;
  /** Garante que a cliente já escolhida apareça mesmo fora das primeiras 200. */
  fallback?: { id: string; name: string } | null;
}

/** Escolha de cliente com busca, usada nas telas da clínica. */
export function ClientSearchSelect({
  id,
  testId = 'client',
  value,
  onChange,
  disabled,
  fallback,
}: Props) {
  const [search] = useState('');
  const { data, loading, refetch } = useQuery<{ clients: { rows: ClientRow[] } }>(
    ClientsListQuery,
    { variables: { search: search || null, limit: 200, offset: 0 } },
  );

  // Cadastrar cliente daqui exige a mesma permissão da tela de clientes; quem
  // só pode ler (profissional) segue apenas escolhendo quem já existe.
  const canCreate = useHasPermission('client.write');
  const [newOpen, setNewOpen] = useState(false);
  const [seedName, setSeedName] = useState('');
  // Mantém a recém-cadastrada na lista mesmo antes do refetch chegar.
  const [created, setCreated] = useState<CreatedClient | null>(null);

  const options = useMemo(() => {
    const rows = data?.clients?.rows ?? [];
    const list = rows.map((c) => ({
      value: c.id,
      label: toDisplayName(c.fullName),
    }));
    const prepend = (item: { id: string; name: string }) => {
      if (!list.some((o) => o.value === item.id)) {
        list.unshift({ value: item.id, label: toDisplayName(item.name) });
      }
    };
    if (created) prepend({ id: created.id, name: created.fullName });
    if (fallback) prepend(fallback);
    return list;
  }, [data, fallback, created]);

  const handleCreated = (client: CreatedClient) => {
    setCreated(client);
    onChange(client.id);
    void refetch();
  };

  return (
    <>
      <SearchableSelect
        id={id}
        testId={testId}
        value={value}
        options={options}
        onChange={onChange}
        disabled={disabled || loading}
        placeholder={loading ? 'Carregando…' : 'Selecione a cliente…'}
        searchPlaceholder="Buscar cliente…"
        emptyText="Nenhuma cliente encontrada."
        action={
          canCreate
            ? {
                label: 'Cadastrar nova cliente',
                testId: `${testId}-new`,
                onSelect: (typed) => {
                  setSeedName(typed);
                  setNewOpen(true);
                },
              }
            : undefined
        }
      />
      {canCreate ? (
        <NewClientDialog
          open={newOpen}
          onOpenChange={setNewOpen}
          initialName={seedName}
          onCreated={handleCreated}
        />
      ) : null}
    </>
  );
}
