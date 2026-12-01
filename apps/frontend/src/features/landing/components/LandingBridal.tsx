import { BTN_LG, BTN_PRIMARY, CARD, H2, LEAD, OVERLINE, WRAP } from './ui';

const TIMELINE = [
  {
    time: '06:30',
    title: 'Madrinhas e mãe da noiva',
    text: 'Penteado e make em paralelo com 2 profissionais',
  },
  { time: '09:00', title: 'Noiva · Pacote Elegance', text: 'Penteado, make-off e retoque' },
  {
    time: '11:30',
    title: 'Saída para o making of',
    text: 'Agenda bloqueada até o fim do penteado',
  },
];

const LINES = [
  { name: 'Penteado de noiva', who: 'Jéssica · 09:00', value: 'R$ 650,00' },
  { name: 'Maquiagem de noiva', who: 'Jéssica · 10:00', value: 'R$ 750,00' },
  { name: 'Sinal pago no agendamento', who: 'Pix · 20/10', value: '− R$ 300,00' },
];

const PAY = ['Pix', 'Cartão de crédito', 'Débito', 'Dinheiro', 'Crédito da cliente'];

export function LandingBridal() {
  return (
    <section id="noivas" className="border-y border-neutral-200 bg-white py-[clamp(56px,8vw,96px)]">
      <div
        className={`${WRAP} grid items-center gap-[clamp(32px,5vw,72px)] min-[901px]:grid-cols-2`}
      >
        <div className="grid min-w-0 gap-5">
          <span className={OVERLINE}>Feito para o dia da noiva</span>
          <h2 className={H2}>O cronograma da noiva e das madrinhas montado sozinho</h2>
          <p className={LEAD}>
            Escolha o pacote e o horário da cerimônia. O Gestor Beauty distribui penteado e
            maquiagem entre as profissionais, reserva a agenda e gera o texto para enviar à noiva.
          </p>
          <ol className="m-0 grid list-none p-0">
            {TIMELINE.map((t, i) => (
              <li
                key={t.time}
                className={`grid grid-cols-[64px_minmax(0,1fr)] gap-3.5 border-t border-neutral-200 py-3 ${i === TIMELINE.length - 1 ? 'border-b' : ''}`}
              >
                <time className="text-[0.95rem] font-semibold tabular-nums text-primary">
                  {t.time}
                </time>
                <div>
                  <b className="block font-serif font-semibold">{t.title}</b>
                  <span className="text-[0.88rem] text-neutral-500">{t.text}</span>
                </div>
              </li>
            ))}
          </ol>
          <div>
            <a href="#comecar" className={`${BTN_PRIMARY} ${BTN_LG}`}>
              Quero para o meu studio
            </a>
          </div>
        </div>

        <figure
          aria-label="Exemplo de comanda com desconto no Gestor Beauty"
          className={`${CARD} m-0 min-w-0 overflow-hidden`}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-neutral-200 px-5 py-4">
            <b className="font-serif text-[1.15rem] font-semibold">Marina Alves</b>
            <span className="text-[0.82rem] tabular-nums text-neutral-500">
              Comanda · 12/12 · aberta
            </span>
          </div>
          <div className="grid px-5 py-2">
            {LINES.map((l) => (
              <div
                key={l.name}
                className="flex justify-between gap-4 border-b border-dashed border-neutral-200 py-[9px] text-[0.93rem] last:border-b-0"
              >
                <span>
                  {l.name}
                  <small className="block text-[0.78rem] text-neutral-500">{l.who}</small>
                </span>
                <span className="whitespace-nowrap tabular-nums">{l.value}</span>
              </div>
            ))}
          </div>
          <div className="grid gap-1 border-t border-neutral-200 bg-neutral-50 px-5 pb-4 pt-3 tabular-nums">
            <div className="flex justify-between gap-3 text-[0.93rem] text-neutral-600">
              <span>Subtotal</span>
              <span>R$ 1.400,00</span>
            </div>
            <div className="flex justify-between gap-3 text-[0.93rem] text-outflow-700">
              <span>Desconto 10%</span>
              <span>− R$ 140,00</span>
            </div>
            <div className="text-[0.78rem] text-neutral-500">
              Concedido por Jéssica em 12/12 às 08:42 · Motivo: indicação de cliente
            </div>
            <div className="mt-1.5 flex justify-between gap-3 border-t border-neutral-200 pt-2.5 text-[1.1rem] font-bold text-neutral-800">
              <span>A receber</span>
              <span>R$ 960,00</span>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="flex flex-wrap gap-1.5 border-t border-neutral-200 px-5 pb-[18px] pt-3"
          >
            {PAY.map((p, i) => (
              <span
                key={p}
                className={`rounded-sm border px-2 py-1 text-xs font-semibold ${i === 0 ? 'border-primary-100 bg-primary-50 text-primary' : 'border-neutral-200 bg-neutral-100 text-neutral-600'}`}
              >
                {p}
              </span>
            ))}
          </div>
        </figure>
      </div>
    </section>
  );
}
