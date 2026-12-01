import { useRef, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CARD, FOCUS, H2, OVERLINE, SECTION, WRAP } from './ui';

const TESTIMONIALS = [
  {
    text: 'Exemplo: como a agenda por profissional acabou com os horários duplicados da recepção.',
    business: 'Salão de beleza',
  },
  {
    text: 'Exemplo: o cronograma da noiva e das madrinhas pronto para mandar no WhatsApp.',
    business: 'Studio de noivas',
  },
  {
    text: 'Exemplo: a comissão de cada profissional calculada no fechamento, sem planilha.',
    business: 'Barbearia',
  },
  {
    text: 'Exemplo: o sinal registrado no agendamento e abatido sozinho na comanda.',
    business: 'Studio de cílios',
  },
  {
    text: 'Exemplo: a ficha de anamnese e o histórico da cliente na mão antes do atendimento.',
    business: 'Clínica de estética',
  },
  {
    text: 'Exemplo: o fechamento do caixa do dia batendo com o Pix e o cartão.',
    business: 'Esmalteria',
  },
  {
    text: 'Exemplo: a previsão de caixa mostrando o mês antes de ele começar.',
    business: 'Profissional autônoma',
  },
  {
    text: 'Exemplo: cada pessoa da equipe vendo só a parte do sistema que precisa.',
    business: 'Rede de salões',
  },
];

const NAV_BTN = `grid size-11 place-items-center rounded-md border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100 ${FOCUS}`;

export function LandingTestimonials() {
  const trackRef = useRef<HTMLDivElement>(null);

  function step(dir: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const first = track.firstElementChild as HTMLElement | null;
    const amount = (first ? first.getBoundingClientRect().width : track.clientWidth) + 16;
    const reduce =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollBy({ left: dir * amount, behavior: reduce ? 'auto' : 'smooth' });
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    }
  }

  return (
    <section id="depoimentos" className={SECTION}>
      <div className={WRAP}>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="grid max-w-[720px] gap-3">
            <span className={OVERLINE}>Depoimentos</span>
            <h2 className={H2}>Quem já organizou o studio com o Gestor Beauty</h2>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Depoimento anterior"
              onClick={() => step(-1)}
              className={NAV_BTN}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Próximo depoimento"
              onClick={() => step(1)}
              className={NAV_BTN}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="mb-5 flex items-start gap-2.5 rounded-md border border-dashed border-neutral-300 bg-white px-4 py-3 text-[0.9rem] text-neutral-600">
          <span>
            <b className="text-neutral-800">Estrutura provisória.</b> Os cartões abaixo são exemplos
            para montar a seção. Substitua cada um por um depoimento real, com nome, negócio e
            autorização da cliente, antes de publicar o site.
          </span>
        </p>
        <div
          ref={trackRef}
          tabIndex={0}
          aria-label="Depoimentos"
          onKeyDown={onKeyDown}
          className={`flex min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto pb-2 ${FOCUS}`}
        >
          {TESTIMONIALS.map((t, i) => (
            <article
              key={t.text}
              aria-label={`Depoimento ${i + 1} de ${TESTIMONIALS.length}`}
              className={`${CARD} grid min-w-0 shrink-0 basis-[86%] snap-start grid-rows-[auto_1fr_auto] gap-4 p-6 min-[621px]:basis-[calc((100%-16px)/2)] min-[961px]:basis-[calc((100%-32px)/3)]`}
            >
              <span className="justify-self-start rounded-sm border border-dashed border-neutral-300 px-1.5 py-0.5 text-[0.68rem] font-semibold uppercase tracking-[0.06em] text-neutral-500">
                Depoimento de exemplo
              </span>
              <blockquote className="m-0 font-serif text-[1.08rem] leading-normal text-neutral-800">
                {`“${t.text}”`}
              </blockquote>
              <footer className="flex items-center gap-3 border-t border-neutral-200 pt-4">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-100 text-[0.85rem] font-semibold text-primary"
                >
                  NC
                </span>
                <div>
                  <b className="block text-[0.95rem]">Nome da cliente</b>
                  <span className="text-[0.85rem] text-neutral-500">{t.business} · Cidade/UF</span>
                </div>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
