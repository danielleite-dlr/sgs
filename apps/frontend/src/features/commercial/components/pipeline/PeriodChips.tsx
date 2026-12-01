import { cn } from '@/lib/utils';

interface Option<T extends string> {
  code: T;
  label: string;
}

interface Props<T extends string> {
  label: string;
  options: Option<T>[];
  value: T | '';
  onChange: (value: T | '') => void;
  /** Quando true, clicar no item já selecionado limpa a seleção. */
  toggleable?: boolean;
  /** Quando informado, mostra antes uma pílula "todos" (valor ''). */
  allLabel?: string;
}

/** Grupo de "pílulas" de seleção única (período, status). */
export function PillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  toggleable = false,
  allLabel,
}: Props<T>) {
  const items: { code: T | ''; label: string }[] = allLabel
    ? [{ code: '', label: allLabel }, ...options]
    : options;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-xs">
      {items.map((o) => {
        const selected = value === o.code;
        return (
          <button
            key={o.code || '__all'}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(selected && toggleable ? '' : o.code)}
            className={cn(
              'min-h-[32px] rounded-full px-sm text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              selected
                ? 'bg-primary font-semibold text-white'
                : 'bg-neutral-50 text-neutral-700 hover:bg-neutral-100',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

interface RangeProps {
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}

export function DateRangeInputs({ from, to, onFrom, onTo }: RangeProps) {
  const cls =
    'min-h-[32px] rounded-md border border-neutral-200 bg-white px-xs text-xs text-neutral-800';
  return (
    <div className="flex items-center gap-xs">
      <input
        type="date"
        aria-label="De"
        value={from}
        onChange={(e) => onFrom(e.target.value)}
        className={cls}
      />
      <span className="text-xs text-neutral-600">até</span>
      <input
        type="date"
        aria-label="Até"
        value={to}
        onChange={(e) => onTo(e.target.value)}
        className={cls}
      />
    </div>
  );
}
