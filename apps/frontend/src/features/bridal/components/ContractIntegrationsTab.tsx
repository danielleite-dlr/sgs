import { useMutation, useQuery } from '@apollo/client';
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  ContractSettingsQuery,
  UpdateContractSettingsMutation,
  type ContractSettingsResult,
  type UpdateContractSettingsResult,
  type UserError,
} from '../api/contracts.api';
import { contractErrorMessage } from '../lib/contract-labels';
import { zapsignDraftFrom, zapsignPatch, type ZapSignDraft } from '../lib/zapsign-settings';
import { ZapSignSettingsCard } from './ZapSignSettingsCard';

/**
 * Aba "Integrações" (fase 16).
 *
 * Fica separada de Configurações de propósito: aquela aba é do contrato — dados do
 * studio, prazos, textos — e esta é só de serviços de fora. Uma coisa não se mistura com
 * a outra, e a próxima integração entra aqui sem mexer no contrato.
 */
export function ContractIntegrationsTab() {
  const { data, loading } = useQuery<ContractSettingsResult>(ContractSettingsQuery);
  if (loading && !data) {
    return <p className="p-md text-sm text-neutral-600">Carregando…</p>;
  }
  if (!data) return null;
  return <IntegrationsForm zapsign={data.contractSettings.zapsign} />;
}

function IntegrationsForm({
  zapsign,
}: {
  zapsign: ContractSettingsResult['contractSettings']['zapsign'];
}) {
  const [save, { loading }] = useMutation<UpdateContractSettingsResult>(
    UpdateContractSettingsMutation,
    { refetchQueries: [{ query: ContractSettingsQuery }] },
  );
  const [draft, setDraft] = useState<ZapSignDraft>(zapsignDraftFrom(zapsign));
  const [errorMsg, setErrorMsg] = useState('');
  const [errorsByField, setErrorsByField] = useState<Record<string, string>>({});

  async function submit() {
    setErrorMsg('');
    setErrorsByField({});
    const patch = zapsignPatch(draft, zapsign);
    if (!patch) {
      toast.info('Nada mudou na integração.');
      return;
    }
    try {
      const res = await save({ variables: { input: { zapsign: patch } } });
      const payload = res.data?.updateContractSettings;
      if (payload?.errors.length) {
        applyServerErrors(payload.errors);
        return;
      }
      if (payload?.settings) setDraft(zapsignDraftFrom(payload.settings.zapsign));
      toast.success('Integração salva.');
    } catch {
      setErrorMsg('Não foi possível salvar a integração. Tente novamente.');
    }
  }

  function applyServerErrors(errors: UserError[]) {
    const byField: Record<string, string> = {};
    for (const e of errors) {
      if (e.field) byField[e.field] = contractErrorMessage(e);
    }
    setErrorsByField(byField);
    const general = errors.find((e) => !e.field || !byField[e.field]);
    setErrorMsg(general ? contractErrorMessage(general) : '');
  }

  return (
    <div className="space-y-md py-md" data-testid="contract-integrations">
      <ZapSignSettingsCard
        zapsign={zapsign}
        draft={draft}
        onChange={setDraft}
        errors={errorsByField}
      />
      {errorMsg && (
        <p role="alert" className="text-sm text-error-600">
          {errorMsg}
        </p>
      )}
      <Button
        type="button"
        disabled={loading}
        data-testid="save-integrations"
        onClick={() => void submit()}
      >
        Salvar integração
      </Button>
    </div>
  );
}
