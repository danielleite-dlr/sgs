import { useState } from 'react';
import { ExternalLink, PhoneMissed, PhoneOutgoing, Send, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { whatsAppChatUrl } from '../../lib/commercial-labels';

/** Grava uma interação; resolve true se gravou. */
export type LogInteraction = (type: 'call' | 'whatsapp' | 'other', notes: string) => Promise<boolean>;

interface SectionProps {
  onLog: LogInteraction;
  onClose: () => void;
}

/** Ligação: "Atendeu" pede o resumo; "Não atendeu" registra na hora. */
export function CallLogSection({ onLog, onClose }: SectionProps) {
  const [answered, setAnswered] = useState(false);
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(notes: string) {
    setBusy(true);
    const ok = await onLog('call', notes);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <section
      aria-label="Registrar ligação"
      data-testid="call-log"
      className="space-y-sm rounded-lg border border-neutral-200 bg-neutral-50 p-md"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-neutral-800">Registrar ligação</h3>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Cancelar" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      {!answered ? (
        <div className="grid grid-cols-2 gap-sm">
          <Button
            type="button"
            className="bg-success-600 text-white hover:bg-success-700"
            onClick={() => setAnswered(true)}
          >
            <PhoneOutgoing className="mr-xs h-4 w-4" aria-hidden />
            Atendeu
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void save('Tentativa de contato — não atendeu')}
          >
            <PhoneMissed className="mr-xs h-4 w-4" aria-hidden />
            Não atendeu
          </Button>
        </div>
      ) : (
        <form
          className="flex items-start gap-xs"
          onSubmit={(e) => {
            e.preventDefault();
            if (summary.trim()) void save(`Contato realizado: ${summary.trim()}`);
          }}
        >
          <Label htmlFor="call-summary" className="sr-only">
            Resumo da conversa
          </Label>
          <Input
            id="call-summary"
            autoFocus
            placeholder="Resumo da conversa..."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          <Button type="submit" size="icon" aria-label="Salvar ligação" disabled={busy || !summary.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      )}
    </section>
  );
}

/** WhatsApp: abre a conversa, registra a mensagem enviada e, se houver, a resposta. */
export function WhatsAppLogSection({ onLog, onClose, phone }: SectionProps & { phone: string | null }) {
  const [message, setMessage] = useState('');
  const [replied, setReplied] = useState<boolean | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const url = whatsAppChatUrl(phone);
  const canSave = message.trim() !== '' && !(replied === true && reply.trim() === '');

  async function save() {
    let notes = `WhatsApp enviado: "${message.trim()}"`;
    if (replied === true) notes += `\nResposta: "${reply.trim()}"`;
    if (replied === false) notes += '\n(Sem resposta imediata)';
    setBusy(true);
    const ok = await onLog('whatsapp', notes);
    setBusy(false);
    if (ok) onClose();
  }

  return (
    <section
      aria-label="Registrar WhatsApp"
      data-testid="whatsapp-log"
      className="space-y-sm rounded-lg border border-neutral-200 bg-neutral-50 p-md"
    >
      <div className="flex items-center justify-between gap-sm">
        <h3 className="text-sm font-semibold text-neutral-800">Registrar WhatsApp</h3>
        <div className="flex items-center gap-xs">
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-xs rounded-md px-sm text-xs font-semibold text-success-700 hover:bg-success-50"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Abrir conversa
            </a>
          )}
          <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label="Cancelar" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <div>
        <Label htmlFor="wa-message" className="text-xs font-semibold text-neutral-700">
          Mensagem enviada
        </Label>
        <Textarea
          id="wa-message"
          autoFocus
          rows={2}
          placeholder="Mensagem enviada..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      {message.trim() && (
        <fieldset className="space-y-xs">
          <legend className="text-xs font-semibold text-neutral-700">Houve resposta?</legend>
          <div className="flex gap-xs">
            {[
              { v: true, l: 'Sim' },
              { v: false, l: 'Não' },
            ].map((o) => (
              <button
                key={o.l}
                type="button"
                aria-pressed={replied === o.v}
                onClick={() => setReplied(replied === o.v ? null : o.v)}
                className={cn(
                  'min-h-[36px] rounded-md border px-md text-sm',
                  replied === o.v
                    ? 'border-primary bg-primary text-white'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50',
                )}
              >
                {o.l}
              </button>
            ))}
          </div>
          {replied === true && (
            <>
              <Label htmlFor="wa-reply" className="sr-only">
                Resposta do cliente
              </Label>
              <Textarea
                id="wa-reply"
                rows={2}
                placeholder="Resposta do cliente..."
                value={reply}
                onChange={(e) => setReply(e.target.value)}
              />
            </>
          )}
        </fieldset>
      )}
      <Button
        type="button"
        size="full"
        className="bg-success-600 text-white hover:bg-success-700"
        disabled={busy || !canSave}
        onClick={() => void save()}
      >
        Salvar registro
      </Button>
    </section>
  );
}
