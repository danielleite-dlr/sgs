import { useRef, useState, type KeyboardEvent } from 'react';
import { CARD, FOCUS, H3, LINK_ARROW, SECTION, SectionHead, WRAP } from './ui';

interface Tab {
  id: string;
  label: string;
  title: string;
  text: string;
  cta?: string;
}

const TABS: Tab[] = [
  {
    id: 'suporte',
    label: 'Suporte',
    title: 'Gente de verdade do outro lado',
    text: 'Quando surgir uma dúvida, você fala com a equipe que conhece o sistema e a rotina de um studio. Sem robô e sem fila de chamados.',
    cta: 'Falar com a equipe',
  },
  {
    id: 'implantacao',
    label: 'Implantação',
    title: 'A gente ajuda a começar',
    text: 'Trazemos seus clientes, serviços e a agenda dos próximos meses para dentro do Gestor Beauty. Você começa a usar com o studio já montado.',
    cta: 'Agendar implantação',
  },
  {
    id: 'permissoes',
    label: 'Permissões',
    title: 'Cada pessoa vê o que precisa',
    text: 'Ligue e desligue áreas do menu para cada pessoa da equipe. A atendente marca horários, a profissional vê a própria agenda e só quem você autorizar concede desconto ou vê o caixa.',
  },
  {
    id: 'seguranca',
    label: 'Segurança',
    title: 'Dados do seu studio separados e protegidos',
    text: 'Os dados de cada negócio ficam isolados no banco. O acesso pode ter verificação em duas etapas, e o tratamento dos dados das clientes segue a LGPD.',
  },
  {
    id: 'celular',
    label: 'No celular',
    title: 'Instale no celular, sem loja de aplicativos',
    text: 'Abra o Gestor Beauty no navegador e adicione à tela inicial. A equipe recebe avisos de novos agendamentos e lembretes direto no celular.',
  },
];

export function LandingDifferentials() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function select(index: number) {
    setActive(index);
    refs.current[index]?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = TABS.length - 1;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next === null) return;
    e.preventDefault();
    select(next);
  }

  return (
    <section id="diferenciais" className={SECTION}>
      <div className={WRAP}>
        <SectionHead overline="Diferenciais" title="Mais do que um sistema" />
        <div className="grid items-start gap-6 min-[821px]:grid-cols-[260px_minmax(0,1fr)]">
          <div
            role="tablist"
            aria-label="Diferenciais"
            className="flex gap-1.5 overflow-x-auto pb-1 min-[821px]:grid min-[821px]:gap-1 min-[821px]:overflow-visible min-[821px]:pb-0"
          >
            {TABS.map((t, i) => {
              const selected = i === active;
              return (
                <button
                  key={t.id}
                  ref={(el) => {
                    refs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${t.id}`}
                  aria-controls={`p-${t.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                  className={`relative min-h-12 whitespace-nowrap rounded-md border px-4 text-left text-[0.98rem] ${FOCUS} ${
                    selected
                      ? "border-neutral-200 bg-white font-semibold text-primary before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:rounded-l-md before:bg-primary before:content-['']"
                      : 'border-transparent bg-transparent font-medium text-neutral-600 hover:bg-white hover:text-neutral-800'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className={CARD}>
            {TABS.map((t, i) => {
              const selected = i === active;
              return (
                <div
                  key={t.id}
                  role="tabpanel"
                  id={`p-${t.id}`}
                  aria-labelledby={`tab-${t.id}`}
                  hidden={!selected}
                  className={selected ? 'grid min-h-[260px] content-start gap-4 p-8' : 'hidden'}
                >
                  <h3 className={H3}>{t.title}</h3>
                  <p className="max-w-[62ch] text-neutral-600">{t.text}</p>
                  {t.cta && (
                    <a href="#comecar" className={LINK_ARROW}>
                      {t.cta} <span aria-hidden="true">→</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
