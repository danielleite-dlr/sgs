import { useState } from 'react';
import { Send } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { CommercialInteraction } from '../../api/deals.api';
import { cn } from '@/lib/utils';
import {
  SYSTEM_INTERACTION,
  formatDateTime,
  interactionTypeLabel,
} from '../../lib/commercial-labels';
import type { LogInteraction } from './ContactLogSections';

export function DealRecordTab({
  entries,
  onLog,
}: {
  entries: CommercialInteraction[];
  onLog: LogInteraction;
}) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!note.trim()) return;
    setBusy(true);
    const ok = await onLog('other', note.trim());
    setBusy(false);
    if (ok) setNote('');
  }

  return (
    <div className="space-y-md">
      <form
        className="flex items-start gap-xs"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <Label htmlFor="record-note" className="sr-only">
          Registrar observação
        </Label>
        <Textarea
          id="record-note"
          rows={2}
          placeholder="Registrar observação..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <Button type="submit" size="icon" aria-label="Enviar observação" disabled={busy || !note.trim()}>
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {entries.length === 0 ? (
        <p className="text-sm italic text-neutral-500">Nenhum registro ainda.</p>
      ) : (
        <ol className="space-y-md border-l-2 border-neutral-200 pl-md" aria-label="Histórico">
          {entries.map((i) => {
            const system = i.type === SYSTEM_INTERACTION;
            return (
              <li key={i.id} className="relative" data-system={system ? 'true' : undefined}>
                <span
                  aria-hidden
                  className={cn(
                    'absolute -left-[23px] top-[6px] h-3 w-3 rounded-full border-2 border-white',
                    system ? 'bg-neutral-400' : 'bg-primary-500',
                  )}
                />
                <div className="flex flex-wrap items-center gap-xs text-xs text-neutral-600">
                  {!system && <Badge variant="secondary">{interactionTypeLabel(i.type)}</Badge>}
                  <span>{formatDateTime(i.occurredAt)}</span>
                  <span>— {i.createdBy?.displayName ?? 'Sistema'}</span>
                </div>
                {i.notes && (
                  <p
                    className={cn(
                      'mt-xs whitespace-pre-wrap break-words text-sm',
                      system
                        ? 'text-neutral-600'
                        : 'rounded-lg bg-neutral-50 p-sm text-neutral-800',
                    )}
                  >
                    {i.notes}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
