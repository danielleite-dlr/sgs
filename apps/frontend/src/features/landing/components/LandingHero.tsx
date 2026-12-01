import { Check } from 'lucide-react';
import { BTN_LG, BTN_OUTLINE, BTN_PRIMARY, LEAD, OVERLINE, WRAP } from './ui';

const CHECKS = [
  'Funciona no computador, no tablet da recepção e no celular',
  'Pix, cartão, dinheiro e crédito da cliente na mesma comanda',
  'Cada pessoa da equipe vê só o que você liberar',
];

type Status = 'scheduled' | 'confirmed' | 'progress' | 'done';

// Classes estáticas para o Tailwind enxergar cada uma.
const STATUS: Record<Status, { label: string; border: string; text: string; bg: string }> = {
  scheduled: {
    label: 'Agendado',
    border: 'border-l-status-scheduled',
    text: 'text-status-scheduled',
    bg: 'bg-status-scheduled',
  },
  confirmed: {
    label: 'Confirmado',
    border: 'border-l-status-confirmed',
    text: 'text-status-confirmed',
    bg: 'bg-status-confirmed',
  },
  progress: {
    label: 'Em atendimento',
    border: 'border-l-status-progress',
    text: 'text-status-progress',
    bg: 'bg-status-progress',
  },
  done: {
    label: 'Concluído',
    border: 'border-l-status-done',
    text: 'text-status-done',
    bg: 'bg-status-done',
  },
};

interface Slip {
  status: Status;
  name: string;
  detail: string;
  row: string;
}

interface AgendaColumn {
  name: string;
  count: string;
  hideOnMobile?: boolean;
  slips: Slip[];
}

const COLUMNS: AgendaColumn[] = [
  {
    name: 'Jéssica',
    count: '4 atendimentos',
    slips: [
      { status: 'done', name: 'Helena Prado', detail: '08:00 – 08:50 · Escova', row: '1' },
      {
        status: 'progress',
        name: 'Marina Alves · Noiva',
        detail: '09:00 – 10:50 · Penteado + make',
        row: '2 / span 2',
      },
      {
        status: 'confirmed',
        name: 'Beatriz Lima',
        detail: '11:00 – 11:50 · Make social',
        row: '4',
      },
      { status: 'scheduled', name: 'Paula Reis', detail: '13:00 – 13:40 · Sobrancelha', row: '6' },
    ],
  },
  {
    name: 'Camila',
    count: '3 atendimentos',
    slips: [
      {
        status: 'confirmed',
        name: 'Madrinha · Lívia',
        detail: '09:00 – 09:50 · Penteado',
        row: '2',
      },
      {
        status: 'confirmed',
        name: 'Madrinha · Sofia',
        detail: '10:00 – 10:50 · Penteado',
        row: '3',
      },
      {
        status: 'scheduled',
        name: 'Clara Mendes',
        detail: '12:00 – 13:30 · Coloração',
        row: '5 / span 2',
      },
    ],
  },
  {
    name: 'Renata',
    count: '2 atendimentos',
    hideOnMobile: true,
    slips: [
      {
        status: 'progress',
        name: 'Ana Duarte',
        detail: '09:00 – 10:30 · Progressiva',
        row: '2 / span 2',
      },
      { status: 'scheduled', name: 'Júlia Rocha', detail: '12:00 – 12:40 · Unhas', row: '5' },
    ],
  },
];

const TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00'];

function AgendaMock() {
  return (
    <figure
      aria-label="Exemplo da agenda por profissional no Gestor Beauty"
      className="m-0 min-w-0 overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3">
        <span className="font-serif text-[1.05rem] font-semibold">Sábado, 12 de dezembro</span>
        <span
          aria-hidden="true"
          className="inline-flex overflow-hidden rounded-md border border-neutral-200 text-[0.78rem] font-semibold"
        >
          <span className="px-2.5 py-[5px] text-neutral-500">Dia</span>
          <span className="bg-primary-100 px-2.5 py-[5px] text-primary">Profissionais</span>
          <span className="px-2.5 py-[5px] text-neutral-500">Semana</span>
        </span>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-[40px_repeat(2,minmax(0,1fr))] text-[0.8rem] sm:grid-cols-[52px_repeat(3,minmax(0,1fr))]"
      >
        <div className="border-b border-neutral-200 bg-white" />
        {COLUMNS.map((col) => (
          <div
            key={col.name}
            className={`overflow-hidden text-ellipsis whitespace-nowrap border-b border-l border-neutral-200 bg-white p-2.5 font-serif text-[0.9rem] font-semibold ${col.hideOnMobile ? 'hidden sm:block' : ''}`}
          >
            {col.name}
            <small className="block font-sans text-[0.7rem] font-medium text-neutral-500">
              {col.count}
            </small>
          </div>
        ))}
        <div className="grid grid-rows-[repeat(6,54px)] text-[0.72rem] tabular-nums text-neutral-500">
          {TIMES.map((t, i) => (
            <span
              key={t}
              className={`pr-2 pt-1 text-right ${i === 0 ? '' : 'border-t border-neutral-200'}`}
            >
              {t}
            </span>
          ))}
        </div>
        {COLUMNS.map((col) => (
          <div
            key={col.name}
            className={`grid grid-rows-[repeat(6,54px)] border-l border-neutral-200 bg-[linear-gradient(#E5E7EB_1px,transparent_1px)] bg-[length:100%_54px] bg-[position:0_-1px] ${col.hideOnMobile ? 'hidden sm:grid' : ''}`}
          >
            {col.slips.map((s) => {
              const st = STATUS[s.status];
              return (
                <div
                  key={s.name}
                  style={{ gridRow: s.row }}
                  className={`mx-1 my-[3px] grid min-w-0 content-start gap-px overflow-hidden rounded-md border border-l-[3px] border-neutral-200 bg-white px-2 py-1.5 ${st.border}`}
                >
                  <span
                    className={`text-[0.62rem] font-semibold uppercase tracking-[0.05em] ${st.text}`}
                  >
                    {st.label}
                  </span>
                  <b className="overflow-hidden text-ellipsis whitespace-nowrap font-serif text-[0.86rem] font-semibold text-neutral-800">
                    {s.name}
                  </b>
                  <span className="overflow-hidden text-ellipsis whitespace-nowrap text-[0.7rem] tabular-nums text-neutral-500">
                    {s.detail}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-neutral-200 bg-white px-4 py-2.5 text-[0.74rem] text-neutral-500">
        {(Object.keys(STATUS) as Status[]).map((k) => (
          <span key={k}>
            <i className={`mr-1.5 inline-block size-2 ${STATUS[k].bg}`} />
            {STATUS[k].label}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}

export function LandingHero() {
  return (
    <section className="border-b border-neutral-200 bg-white pb-[clamp(48px,7vw,88px)] pt-[clamp(40px,7vw,88px)]">
      <div
        className={`${WRAP} grid items-center gap-[clamp(32px,5vw,64px)] min-[901px]:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]`}
      >
        <div className="grid min-w-0 gap-[22px]">
          <span className={OVERLINE}>Sistema de gestão para beleza</span>
          <h1 className="font-serif text-[clamp(2.1rem,4.6vw,3.35rem)] font-semibold leading-[1.1] tracking-[-0.02em] text-neutral-800 [text-wrap:balance]">
            Agenda, comanda e caixa do seu studio no mesmo lugar.
          </h1>
          <p className={LEAD}>
            O Gestor Beauty organiza o dia de salões, barbearias, clínicas de estética e studios de
            noivas: do horário marcado ao pagamento recebido, com a comissão de cada profissional já
            calculada.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#comecar" className={`${BTN_PRIMARY} ${BTN_LG}`}>
              Começar teste grátis
            </a>
            <a href="#solucoes" className={`${BTN_OUTLINE} ${BTN_LG}`}>
              Ver as soluções
            </a>
          </div>
          <ul className="m-0 mt-1 grid list-none gap-2 p-0 text-[0.95rem] text-neutral-600">
            {CHECKS.map((c) => (
              <li key={c} className="flex items-start gap-2.5">
                <Check
                  size={16}
                  strokeWidth={2.5}
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-success-700"
                />
                {c}
              </li>
            ))}
          </ul>
        </div>
        <AgendaMock />
      </div>
    </section>
  );
}
