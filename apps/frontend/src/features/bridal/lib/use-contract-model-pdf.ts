import { useEffect, useRef, useState } from 'react';
import { useApolloClient } from '@apollo/client';
import { ContractModelPdfQuery, type ContractModelPdfResult } from '../api/contracts.api';
import { base64ToBlob } from './contract-preview';

export interface ContractModelState {
  /** blob: do PDF em branco; null enquanto carrega ou se falhou. */
  url: string | null;
  loading: boolean;
}

/**
 * O contrato em branco em PDF, com o papel timbrado e as tabelas do documento de verdade.
 *
 * O painel mostra isto enquanto a prévia não pode ser gerada (ela exige cliente e data do
 * evento). Um PDF por tipo de evento, guardado enquanto o formulário está aberto: alternar
 * noiva/debutante não refaz a chamada. Nada aqui depende do que já foi digitado.
 */
export function useContractModelPdf(
  kind: 'noiva' | 'debutante',
  enabled: boolean,
): ContractModelState {
  const client = useApolloClient();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const byKind = useRef(new Map<string, string>());

  useEffect(() => {
    if (!enabled) return;
    const hit = byKind.current.get(kind);
    if (hit) {
      setUrl(hit);
      return;
    }
    let alive = true;
    setLoading(true);
    client
      .query<ContractModelPdfResult>({
        query: ContractModelPdfQuery,
        variables: { kind },
        fetchPolicy: 'no-cache',
      })
      .then((res) => {
        const p = res.data.contractModelPdf;
        if (!alive || !p.base64) return;
        const next = URL.createObjectURL(base64ToBlob(p.base64, 'application/pdf'));
        byKind.current.set(kind, next);
        setUrl(next);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [client, kind, enabled]);

  useEffect(() => {
    const cache = byKind.current;
    return () => {
      for (const u of cache.values()) URL.revokeObjectURL(u);
      cache.clear();
    };
  }, []);

  return { url, loading };
}
