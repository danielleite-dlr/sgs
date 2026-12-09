import { useQuery } from '@apollo/client';
import { ClipboardList, FileText } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { isoToBrDate } from '@/lib/date-br';
import { toDisplayName } from '@/lib/format-name';
import { useHasAccess } from '@/features/access/access-hooks';
import {
  AnamnesisResponsesQuery,
  ClinicalRecordsQuery,
  type AnamnesisResponse,
  type ClinicalRecord,
} from '../api/clinic.api';

/**
 * Fase 14 — aba Prontuário na ficha da cliente: atendimentos e fichas de
 * anamnese dela, em ordem do mais recente para o mais antigo.
 */
export function ClientClinicalTab({ clientId }: { clientId: string }) {
  const canSeeAnamnesis = useHasAccess('anamnese-fichas');

  const { data, loading } = useQuery<{ clinicalRecords: ClinicalRecord[] }>(
    ClinicalRecordsQuery,
    { variables: { clientId, limit: 100, offset: 0 } },
  );
  const { data: fichas } = useQuery<{ anamnesisResponses: AnamnesisResponse[] }>(
    AnamnesisResponsesQuery,
    { variables: { clientId, limit: 50, offset: 0 }, skip: !canSeeAnamnesis },
  );

  const records = data?.clinicalRecords ?? [];
  const responses = fichas?.anamnesisResponses ?? [];

  if (loading && records.length === 0) {
    return (
      <Card>
        <CardContent className="space-y-3 p-lg">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-lg">
          <h2 className="mb-3 flex items-center gap-2 text-body font-semibold">
            <ClipboardList className="size-4 text-neutral-500" aria-hidden />
            Atendimentos
          </h2>
          {records.length === 0 ? (
            <p className="text-body text-neutral-600">
              Nenhum registro de prontuário para esta cliente.
            </p>
          ) : (
            <ol className="space-y-3">
              {records.map((r) => (
                <li
                  key={r.id}
                  className="border-l-2 border-neutral-200 pl-3"
                  data-testid={`cliente-prontuario-${r.id}`}
                >
                  <p className="text-caption text-neutral-500">
                    {isoToBrDate(r.performedAt.slice(0, 10))}
                    {r.professionalName
                      ? ` · ${toDisplayName(r.professionalName)}`
                      : ''}
                  </p>
                  <p className="font-medium">{r.procedureName}</p>
                  {r.notes ? (
                    <p className="whitespace-pre-wrap text-body text-neutral-700">
                      {r.notes}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>

      {canSeeAnamnesis ? (
        <Card>
          <CardContent className="p-lg">
            <h2 className="mb-3 flex items-center gap-2 text-body font-semibold">
              <FileText className="size-4 text-neutral-500" aria-hidden />
              Fichas de anamnese
            </h2>
            {responses.length === 0 ? (
              <p className="text-body text-neutral-600">
                Nenhuma ficha de anamnese preenchida.
              </p>
            ) : (
              <ul className="space-y-3">
                {responses.map((r) => (
                  <li key={r.id} data-testid={`cliente-ficha-${r.id}`}>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{r.formName}</span>
                      <Badge variant="outline">
                        {isoToBrDate(r.filledAt.slice(0, 10))}
                      </Badge>
                    </div>
                    <dl className="mt-1 space-y-1">
                      {r.answers.map((a) => (
                        <div key={a.id} className="text-body">
                          <dt className="inline text-neutral-500">{a.label}: </dt>
                          <dd className="inline whitespace-pre-wrap text-neutral-800">
                            {a.display}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
