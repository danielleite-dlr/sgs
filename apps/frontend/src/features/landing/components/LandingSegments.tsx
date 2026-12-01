import type { ReactNode } from 'react';
import { Home, Eye, FlaskConical, Scissors, User, Wine } from 'lucide-react';
import {
  BTN_LG,
  BTN_PRIMARY,
  BulletList,
  CARD,
  H3,
  LINK_ARROW,
  SECTION,
  SectionHead,
  WRAP,
} from './ui';

interface Segment {
  title: string;
  icon: ReactNode;
  items: string[];
  href: string;
  link: string;
}

const ICON = { size: 22, strokeWidth: 1.8, 'aria-hidden': true } as const;

const SEGMENTS: Segment[] = [
  {
    title: 'Salão de beleza',
    icon: <Scissors {...ICON} />,
    items: [
      'Agenda por profissional e por cadeira',
      'Comissão calculada por serviço',
      'Caixa com abertura e fechamento do dia',
    ],
    href: '#solucoes',
    link: 'Soluções para salões',
  },
  {
    title: 'Studio de noivas e maquiagem',
    icon: <Wine {...ICON} />,
    items: [
      'Cronograma do dia da noiva por pacote',
      'Madrinhas e acompanhantes na mesma agenda',
      'Contrato com parcelas e assinatura digital',
    ],
    href: '#noivas',
    link: 'Soluções para noivas',
  },
  {
    title: 'Barbearia',
    icon: <Home {...ICON} />,
    items: [
      'Horários de 15, 20 ou 30 minutos',
      'Produtos vendidos junto com o corte',
      'Lembrete de retorno para o cliente',
    ],
    href: '#solucoes',
    link: 'Soluções para barbearias',
  },
  {
    title: 'Clínica de estética',
    icon: <FlaskConical {...ICON} />,
    items: [
      'Ficha de anamnese da cliente',
      'Pacotes de sessões com saldo',
      'Controle de estoque de produtos',
    ],
    href: '#solucoes',
    link: 'Soluções para clínicas',
  },
  {
    title: 'Unhas, cílios e sobrancelhas',
    icon: <Eye {...ICON} />,
    items: [
      'Agendamento com sinal antecipado',
      'Histórico de cada cliente',
      'Aniversariantes do mês para contatar',
    ],
    href: '#solucoes',
    link: 'Soluções para studios',
  },
  {
    title: 'Profissional autônoma',
    icon: <User {...ICON} />,
    items: [
      'Agenda no celular, sem caderno',
      'Entradas e saídas do mês',
      'Previsão de caixa das próximas semanas',
    ],
    href: '#solucoes',
    link: 'Soluções para autônomas',
  },
];

export function LandingSegments() {
  return (
    <section id="para-quem" className={SECTION}>
      <div className={WRAP}>
        <SectionHead overline="Para quem é" title="Um sistema para cada jeito de atender beleza">
          <p className="max-w-[60ch] text-[1.08rem] text-neutral-600">
            Salão com várias cadeiras ou studio de uma profissional só, a rotina muda. O Gestor
            Beauty se ajusta ao seu tipo de negócio.
          </p>
        </SectionHead>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SEGMENTS.map((s) => (
            <article key={s.title} className={`${CARD} grid gap-3.5 p-6`}>
              <span className="grid size-10 place-items-center rounded-md bg-primary-50 text-primary">
                {s.icon}
              </span>
              <h3 className={H3}>{s.title}</h3>
              <BulletList items={s.items} />
              <a href={s.href} className={LINK_ARROW}>
                {s.link} <span aria-hidden="true">→</span>
              </a>
            </article>
          ))}
        </div>
        <div className="mt-8">
          <a href="#comecar" className={`${BTN_PRIMARY} ${BTN_LG}`}>
            Começar teste grátis
          </a>
        </div>
      </div>
    </section>
  );
}
