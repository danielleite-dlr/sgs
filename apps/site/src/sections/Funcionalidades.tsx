import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Slide } from '@/components/Slide';
import { FOCUS, SectionHead, WRAP } from '@/components/ui';
import { AgendaMock } from './mocks/AgendaMock';
import { AnamneseMock } from './mocks/AnamneseMock';
import { ComercialMock } from './mocks/ComercialMock';
import { ContratosMock } from './mocks/ContratosMock';
import { FinanceiroMock } from './mocks/FinanceiroMock';
import { NoivasMock } from './mocks/NoivasMock';

interface Aba {
  id: string;
  rotulo: string;
  titulo: string;
  texto: string;
  itens: string[];
  tela: () => ReactNode;
}

const ABAS: Aba[] = [
  {
    id: 'agenda',
    rotulo: 'Agenda',
    titulo: 'Toda a equipe numa tela só.',
    texto:
      'Cada profissional tem sua coluna, com cores por pessoa e a linha do horário atual. Dá para ver o buraco na agenda antes da cliente ligar.',
    itens: [
      'Visão por dia e por semana',
      'Bloqueio de horário',
      'Busca de clientes do dia',
      'Cores por profissional',
    ],
    tela: AgendaMock,
  },
  {
    id: 'noivas',
    rotulo: 'Noivas e eventos',
    titulo: 'A agenda do casamento se monta sozinha.',
    texto:
      'Cadastre a noiva, as madrinhas e os serviços do pacote. A IA distribui os horários entre as profissionais e marca o que já está coberto pelo contrato.',
    itens: [
      'Cronograma do dia do evento',
      'Assistente da noiva com diária',
      'Agenda refeita com IA em um clique',
      'Noiva, madrinhas e convidadas num cadastro só',
      'Prova de make e penteado marcada',
    ],
    tela: NoivasMock,
  },
  {
    id: 'contratos',
    rotulo: 'Contratos',
    titulo: 'Sinal, saldo e prazo de cada noiva.',
    texto:
      'Cada contrato mostra o total, quanto já foi pago e quando vence. Os filtros separam quem está com entrada pendente e quem já quitou.',
    itens: [
      'Aceite do contrato pela cliente',
      'Alerta de vencimento em 3 dias',
      'Quitado, vencido ou aguardando',
      'Sinal, parcelas e saldo a receber',
    ],
    tela: ContratosMock,
  },
  {
    id: 'comercial',
    rotulo: 'Comercial',
    titulo: 'Nenhum orçamento esquecido no WhatsApp.',
    texto:
      'Os pedidos de orçamento viram cards num funil, da prospecção à negociação. O card fica vermelho quando a conversa esfria.',
    itens: [
      'Leads vindos do WhatsApp',
      'Valor em aberto por etapa',
      'Alerta de dias sem interação',
      'Funil da prospecção à negociação',
    ],
    tela: ComercialMock,
  },
  {
    id: 'anamnese',
    rotulo: 'Anamnese',
    titulo: 'A ficha da cliente antes de cada procedimento.',
    texto:
      'Alergias, uso de ácidos, gravidez e química recente ficam registrados na ficha da cliente. A profissional vê o alerta antes de começar o atendimento.',
    itens: [
      'Alerta de alergia em destaque',
      'Acesso restrito, como a LGPD pede para dado de saúde',
      'Histórico de quem atualizou e quando',
    ],
    tela: AnamneseMock,
  },
  {
    id: 'financeiro',
    rotulo: 'Financeiro',
    titulo: 'Quanto vai entrar e quanto vai sair.',
    texto:
      'A previsão de caixa junta comandas, parcelas de contrato e custos da equipe, semana a semana.',
    itens: ['Entradas e saídas previstas', 'Custo profissional e operacional', 'Valores em atraso destacados'],
    tela: FinanceiroMock,
  },
];

const SETA =
  `inline-flex size-12 items-center justify-center rounded-full border border-gb-line bg-white text-gb-ink hover:bg-gb-wash ${FOCUS}`;

/** De quanto em quanto tempo o carrossel troca de aba sozinho. */
const INTERVALO = 3000;

export function Funcionalidades() {
  const [atual, setAtual] = useState(0);
  /**
   * O giro para de vez assim que a pessoa escolhe uma aba: puxar a tela de quem
   * acabou de pedir para ver outra coisa é pior do que não girar. Enquanto ela
   * só lê, pausa com o ponteiro ou o foco dentro do carrossel.
   */
  const [girando, setGirando] = useState(true);
  const [pausado, setPausado] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const total = ABAS.length;

  const ir = (i: number, foco = false) => {
    const proximo = (i + total) % total;
    setGirando(false);
    setAtual(proximo);
    if (foco) tabs.current[proximo]?.focus();
  };

  useEffect(() => {
    if (!girando || pausado) return;
    // Quem pediu menos movimento no sistema não recebe tela trocando sozinha.
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const relogio = window.setInterval(() => setAtual((i) => (i + 1) % total), INTERVALO);
    return () => window.clearInterval(relogio);
  }, [girando, pausado, total]);

  const aoTeclar = (e: React.KeyboardEvent) => {
    const mapa: Record<string, number> = {
      ArrowRight: atual + 1,
      ArrowLeft: atual - 1,
      Home: 0,
      End: total - 1,
    };
    const destino = mapa[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    ir(destino, true);
  };

  const aba = ABAS[atual];
  const Tela = aba.tela;

  return (
    <section id="funcionalidades" className="bg-gb-wash py-[80px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Funcionalidades" title="Tudo que o balcão faz no papel, aqui faz sozinho.">
          <p className="m-0 text-lg leading-relaxed text-gb-body">
            Telas do sistema com dados de exemplo.
          </p>
        </SectionHead>

        <div
          className="flex flex-col gap-10"
          onMouseEnter={() => setPausado(true)}
          onMouseLeave={() => setPausado(false)}
          onFocus={() => setPausado(true)}
          onBlur={() => setPausado(false)}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div role="tablist" aria-label="Funcionalidades" className="flex flex-wrap gap-2" onKeyDown={aoTeclar}>
              {ABAS.map((a, i) => (
                <button
                  key={a.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`aba-${a.id}`}
                  aria-selected={i === atual}
                  aria-controls={`painel-${a.id}`}
                  tabIndex={i === atual ? 0 : -1}
                  onClick={() => ir(i)}
                  className={`min-h-11 rounded-full border px-[18px] text-[15px] font-semibold transition-colors motion-reduce:transition-none ${FOCUS} ${
                    i === atual
                      ? 'border-primary bg-primary text-white'
                      : 'border-gb-line bg-white text-gb-ink hover:bg-gb-lilac'
                  }`}
                >
                  {a.rotulo}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <button type="button" aria-label="Funcionalidade anterior" onClick={() => ir(atual - 1)} className={SETA}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <span className="min-w-11 text-center text-sm font-semibold text-gb-body">
                {atual + 1} / {total}
              </span>
              <button type="button" aria-label="Próxima funcionalidade" onClick={() => ir(atual + 1)} className={SETA}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>

          <div
            id={`painel-${aba.id}`}
            role="tabpanel"
            aria-labelledby={`aba-${aba.id}`}
            aria-live={girando && !pausado ? 'off' : 'polite'}
            tabIndex={0}
            className={`rounded-sm ${FOCUS}`}
          >
            <Slide titulo={aba.titulo} texto={aba.texto} itens={aba.itens}>
              <Tela />
            </Slide>
          </div>
        </div>
      </div>
    </section>
  );
}

export { ABAS as ABAS_FUNCIONALIDADES };
