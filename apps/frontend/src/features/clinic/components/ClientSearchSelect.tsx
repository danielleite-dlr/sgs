import { useMemo, useState } from 'react';
import { useQuery } from '@apollo/client';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { ClientsListQuery } from '@/features/clients/api/clients.api';
import { toDisplayName } from '@/lib/format-name';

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
  const { data, loading } = useQuery<{ clients: { rows: ClientRow[] } }>(
    ClientsListQuery,
    { variables: { search: search || null, limit: 200, offset: 0 } },
  );

  const options = useMemo(() => {
    const rows = data?.clients?.rows ?? [];
    const list = rows.map((c) => ({
      value: c.id,
      label: toDisplayName(c.fullName),
    }));
    if (fallback && !list.some((o) => o.value === fallback.id)) {
      list.unshift({ value: fallback.id, label: toDisplayName(fallback.name) });
    }
    return list;
  }, [data, fallback]);

  return (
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
    />
  );
}
