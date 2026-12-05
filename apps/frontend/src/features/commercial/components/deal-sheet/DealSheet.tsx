import { useEffect, useRef, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { useMutation, useQuery } from '@apollo/client';
import { Link } from 'react-router-dom';
import {
  Bell,
  Copy,
  ExternalLink,
  Maximize2,
  MessageCircle,
  Minimize2,
  Pencil,
  Phone,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  CreateCommercialInteractionMutation,
  type CommercialDeal,
  type CommercialInteractionPayload,
  type CommercialMember,
  type CommercialStage,
} from '../../api/deals.api';
import {
  CommercialLeadQuery,
  UpdateCommercialLeadMutation,
  type CommercialLead,
  type CommercialLeadPayload,
} from '../../api/leads.api';
import { firstError } from '../../lib/commercial-labels';
import { initials, recordEntries } from '../../lib/pipeline';
import { CallLogSection, WhatsAppLogSection, type LogInteraction } from './ContactLogSections';
import { DealInfoTab } from './DealInfoTab';
import { DealRecordTab } from './DealRecordTab';
import { DealRemindersList, QuickReminderForm } from './DealReminders';
import { useLeadReminders } from './use-lead-reminders';

type Tab = 'info' | 'record';
type Contact = 'call' | 'whatsapp' | null;

interface Props {
  deal: CommercialDeal | null;
  open: boolean;
  onClose: () => void;
  stages: CommercialStage[];
  assignees: CommercialMember[];
  isManager: boolean;
  onStageChange: (deal: CommercialDeal, stage: CommercialStage) => void;
  /** Recarregar o quadro após alterações. */
  onChanged: () => void;
}

/**
 * Painel do negócio no Pipeline (modelo Atimos): lateral por padrão, expansível para
 * janela central sem perder o que foi digitado. ESC e clique fora fecham.
 */
export function DealSheet({
  deal,
  open,
  onClose,
  stages,
  assignees,
  isManager,
  onStageChange,
  onChanged,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!open) setExpanded(false);
  }, [open]);

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[rgba(31,41,55,0.35)] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          data-testid="deal-sheet"
          data-mode={expanded ? 'expanded' : 'drawer'}
          aria-describedby={undefined}
          onEscapeKeyDown={(e) => {
            // Esc dentro de um campo com edição local (ex.: telefone) só cancela a edição.
            if ((e.target as HTMLElement | null)?.dataset?.escLocal) e.preventDefault();
          }}
          className={cn(
            'fixed z-50 flex flex-col bg-white shadow-sm focus:outline-none',
            expanded
              ? 'left-1/2 top-1/2 h-[88vh] w-[92vw] max-w-[1000px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-neutral-200 data-[state=open]:animate-in data-[state=open]:zoom-in-95'
              : 'inset-y-0 right-0 h-full w-full border-l border-neutral-200 sm:max-w-[480px] data-[state=open]:animate-in data-[state=open]:slide-in-from-right',
          )}
        >
          {deal ? (
            <DealSheetBody
              key={deal.id}
              deal={deal}
              expanded={expanded}
              onToggleExpanded={() => setExpanded((e) => !e)}
              stages={stages}
              assignees={assignees}
              isManager={isManager}
              onStageChange={onStageChange}
              onChanged={onChanged}
            />
          ) : (
            <div className="p-lg">
              <DialogPrimitive.Title className="sr-only">Carregando negócio</DialogPrimitive.Title>
              <Skeleton className="h-40 w-full" />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function DealSheetBody({
  deal,
  expanded,
  onToggleExpanded,
  stages,
  assignees,
  isManager,
  onStageChange,
  onChanged,
}: Omit<Props, 'open' | 'onClose' | 'deal'> & {
  deal: CommercialDeal;
  expanded: boolean;
  onToggleExpanded: () => void;
}) {
  const [tab, setTab] = useState<Tab>('info');
  const [contact, setContact] = useState<Contact>(null);
  const [reminderOpen, setReminderOpen] = useState(false);

  const { data, refetch } = useQuery<{ commercialLead: CommercialLead | null }>(CommercialLeadQuery, {
    variables: { id: deal.leadId, limit: 100 },
    fetchPolicy: 'cache-and-network',
  });
  const lead = data?.commercialLead ?? null;
  const reminders = useLeadReminders(deal.leadId);
  const entries = recordEntries(lead?.interactions ?? [], deal.id);

  const [createInteraction] = useMutation<{
    createCommercialInteraction: CommercialInteractionPayload;
  }>(CreateCommercialInteractionMutation);

  // O histórico é gravado pelo servidor: quando o negócio muda (pelo painel ou pelo quadro),
  // recarrega a ficha e os lembretes para mostrar as entradas novas.
  const signature = [
    deal.stage.id,
    deal.status,
    deal.assignee?.id ?? '',
    deal.eventDate ?? '',
    deal.finalAmount ?? '',
    deal.discountAmount,
    deal.location ?? '',
  ].join('|');
  const firstSignature = useRef(signature);
  const refetchLead = refetch;
  const reloadReminders = reminders.reload;
  useEffect(() => {
    if (signature === firstSignature.current) return;
    firstSignature.current = signature;
    void refetchLead();
    reloadReminders();
  }, [signature, refetchLead, reloadReminders]);

  const reloadAll = () => {
    void refetch();
    reminders.reload();
    onChanged();
  };

  const logInteraction: LogInteraction = async (type, notes) => {
    try {
      const res = await createInteraction({
        variables: { input: { leadId: deal.leadId, dealId: deal.id, type, notes } },
      });
      const p = res.data?.createCommercialInteraction;
      if (!p?.interaction) {
        toast.error(firstError(p?.errors, 'Não foi possível registrar.'));
        return false;
      }
      toast.success('Registro salvo.');
      reloadAll();
      return true;
    } catch {
      toast.error('Não foi possível registrar. Tente novamente.');
      return false;
    }
  };

  const contactSection =
    contact === 'call' ? (
      <CallLogSection onLog={logInteraction} onClose={() => setContact(null)} />
    ) : contact === 'whatsapp' ? (
      <WhatsAppLogSection
        phone={lead?.phone ?? deal.lead.phone}
        onLog={logInteraction}
        onClose={() => setContact(null)}
      />
    ) : null;

  const contactButtons = (size: 'header' | 'footer') => (
    <>
      <Button
        type="button"
        variant="outline"
        aria-pressed={contact === 'call'}
        className={cn(size === 'header' && 'h-9 px-sm text-xs', contact === 'call' && 'bg-neutral-100')}
        onClick={() => setContact((c) => (c === 'call' ? null : 'call'))}
      >
        <Phone className="mr-xs h-4 w-4" aria-hidden />
        {size === 'header' ? 'Ligação' : 'Registrar Ligação'}
      </Button>
      <Button
        type="button"
        aria-pressed={contact === 'whatsapp'}
        className={cn(
          'bg-success-600 text-white hover:bg-success-700',
          size === 'header' && 'h-9 px-sm text-xs',
        )}
        onClick={() => setContact((c) => (c === 'whatsapp' ? null : 'whatsapp'))}
      >
        <MessageCircle className="mr-xs h-4 w-4" aria-hidden />
        {size === 'header' ? 'WhatsApp' : 'Registrar WhatsApp'}
      </Button>
    </>
  );

  return (
    <>
      <header className="flex items-start gap-sm border-b border-neutral-200 px-lg pb-sm pt-md">
        <span
          aria-hidden
          className={cn(
            'flex shrink-0 items-center justify-center rounded-full bg-primary-50 font-bold text-primary-700',
            expanded ? 'h-12 w-12' : 'h-10 w-10',
          )}
        >
          {initials(deal.lead.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <DialogPrimitive.Title className="truncate font-serif text-lg font-semibold text-neutral-900">
            {deal.lead.fullName}
          </DialogPrimitive.Title>
          <Link
            to={`/comercial/leads/${deal.leadId}`}
            className="inline-flex items-center gap-xs text-xs font-semibold text-primary-700 hover:underline"
          >
            <ExternalLink className="h-3 w-3" aria-hidden />
            Ver ficha do lead
          </Link>
        </div>
        {expanded && <div className="hidden gap-xs sm:flex">{contactButtons('header')}</div>}
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-9 w-9 shrink-0"
          aria-label={expanded ? 'Minimizar' : 'Expandir'}
          title={expanded ? 'Minimizar' : 'Expandir'}
          onClick={onToggleExpanded}
        >
          {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </Button>
        <DialogPrimitive.Close asChild>
          <Button type="button" variant="outline" size="icon" className="h-9 w-9 shrink-0" aria-label="Fechar">
            <X className="h-4 w-4" />
          </Button>
        </DialogPrimitive.Close>
      </header>

      <div className="flex flex-wrap items-center gap-xs border-b border-neutral-200 px-lg py-sm">
        <PhoneEditor lead={lead} fallback={deal.lead.phone} onSaved={reloadAll} />
        <Button
          type="button"
          className="ml-auto h-9 px-sm text-xs"
          aria-expanded={reminderOpen}
          onClick={() => setReminderOpen((o) => !o)}
        >
          <Bell className="mr-xs h-4 w-4" aria-hidden />+ Lembrete
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto px-lg py-md">
        {reminderOpen && (
          <div className="mb-md">
            <QuickReminderForm
              leadId={deal.leadId}
              dealId={deal.id}
              onClose={() => setReminderOpen(false)}
              onCreated={reminders.reload}
            />
          </div>
        )}
        {expanded && contactSection && <div className="mb-md">{contactSection}</div>}

        <div role="tablist" aria-label="Seções do negócio" className="mb-md flex gap-md border-b border-neutral-200">
          {(
            [
              { id: 'info', label: 'Informações' },
              { id: 'record', label: 'Registro' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`ds-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`ds-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn(
                '-mb-px inline-flex min-h-[44px] items-center gap-xs border-b-2 px-xs text-sm',
                tab === t.id
                  ? 'border-primary font-semibold text-primary-700'
                  : 'border-transparent text-neutral-600 hover:text-neutral-900',
              )}
            >
              {t.label}
              {t.id === 'record' && entries.length > 0 && (
                <span className="rounded-full bg-error-500 px-[6px] text-[11px] font-bold text-white">
                  {entries.length}
                </span>
              )}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`ds-panel-${tab}`} aria-labelledby={`ds-tab-${tab}`}>
          {tab === 'info' ? (
            <DealInfoTab
              deal={deal}
              stages={stages}
              assignees={assignees}
              isManager={isManager}
              expanded={expanded}
              onStageChange={(s) => onStageChange(deal, s)}
              onSaved={reloadAll}
              reminders={
                <DealRemindersList
                  items={reminders.items}
                  loading={reminders.loading}
                  onChanged={reminders.reload}
                  columns={expanded ? 2 : 1}
                />
              }
            />
          ) : (
            <DealRecordTab entries={entries} onLog={logInteraction} />
          )}
        </div>
      </div>

      {!expanded && (
        <footer data-testid="deal-sheet-footer" className="space-y-sm border-t border-neutral-200 px-lg py-md">
          {contactSection}
          <div className="grid grid-cols-2 gap-sm">{contactButtons('footer')}</div>
        </footer>
      )}
    </>
  );
}

/** Telefone com copiar e edição inline (Enter/fora do campo salva, Esc cancela). */
function PhoneEditor({
  lead,
  fallback,
  onSaved,
}: {
  lead: CommercialLead | null;
  fallback: string | null;
  onSaved: () => void;
}) {
  const phone = lead?.phone ?? fallback;
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(phone ?? '');
  const [copied, setCopied] = useState(false);
  const cancelled = useRef(false);
  const [updateLead, { loading }] = useMutation<{ updateCommercialLead: CommercialLeadPayload }>(
    UpdateCommercialLeadMutation,
  );

  async function save() {
    if (cancelled.current) {
      cancelled.current = false;
      setEditing(false);
      return;
    }
    const v = value.trim();
    setEditing(false);
    if (!lead || v === (phone ?? '')) return;
    try {
      const res = await updateLead({ variables: { input: { id: lead.id, phone: v || null } } });
      const p = res.data?.updateCommercialLead;
      if (!p?.lead) {
        toast.error(firstError(p?.errors, 'Não foi possível salvar o telefone.'));
        setValue(phone ?? '');
        return;
      }
      toast.success('Telefone atualizado.');
      onSaved();
    } catch {
      toast.error('Não foi possível salvar o telefone.');
      setValue(phone ?? '');
    }
  }

  async function copy() {
    if (!phone) return;
    try {
      await navigator.clipboard.writeText(phone.replace(/\D/g, ''));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error('Não foi possível copiar.');
    }
  }

  if (editing) {
    return (
      <input
        aria-label="Telefone"
        data-esc-local="true"
        type="tel"
        autoFocus
        className="min-h-[36px] w-48 rounded-md border border-primary-300 px-sm font-mono text-sm"
        value={value}
        disabled={loading}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => void save()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            e.currentTarget.blur();
          }
          if (e.key === 'Escape') {
            // Esc cancela a edição (o painel ignora este Esc via data-esc-local).
            e.preventDefault();
            cancelled.current = true;
            setValue(phone ?? '');
            e.currentTarget.blur();
          }
        }}
      />
    );
  }
  return (
    <div className="flex items-center gap-xs">
      <span className="font-mono text-sm text-neutral-800">{phone ?? 'Sem telefone'}</span>
      {phone && (
        <button
          type="button"
          aria-label="Copiar telefone"
          onClick={() => void copy()}
          className="inline-flex h-8 items-center gap-[2px] rounded-md px-xs text-xs text-neutral-500 hover:bg-neutral-50"
        >
          <Copy className="h-3.5 w-3.5" />
          {copied && <span className="text-success-700">Copiado!</span>}
        </button>
      )}
      {lead && (
        <button
          type="button"
          aria-label="Editar telefone"
          onClick={() => {
            setValue(phone ?? '');
            setEditing(true);
          }}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-50"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
