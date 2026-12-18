import { useRef, useState, type ReactNode } from 'react';
import { Slide, type Destaque } from '@/components/Slide';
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
  destaques: Destaque[];
  tela: () => ReactNode;
}

const ABAS: Aba[] = [
  {
    id: 'agenda',
    rotulo: 'Agenda',
    titulo: 'Toda a equipe numa tela só.',
    texto:
      'Cada profissional tem sua coluna, com cores por pessoa e a linha do horário atual. Dá para ver o buraco na agenda antes da cliente ligar.',
    itens: ['Visão por dia e por semana', 'Bloqueio de horário', 'Busca de clientes do dia'],
    destaques: [
      { icone: 'calendario', titulo: 'Dia ou semana', texto: 'Troque a visão com um clique e veja a ocupação de cada cadeira.' },
      { icone: 'sino', titulo: 'Bloqueio de horário', texto: 'Almoço, folga ou curso fora da agenda sem apagar nada.' },
      { icone: 'documento', titulo: 'Cores por profissional', texto: 'Cada pessoa da equipe com a sua cor, fácil de achar no meio do dia.' },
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
    ],
    destaques: [
      { icone: 'coracao', titulo: 'Grupo da noiva', texto: 'Noiva, madrinhas, mãe e convidadas num cadastro só.' },
      { icone: 'calendario', titulo: 'Agenda com IA', texto: 'Os horários do dia do casamento distribuídos entre as profissionais.' },
      { icone: 'check', titulo: 'Teste da noiva', texto: 'Prova de make e penteado marcada e acompanhada.' },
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
    ],
    destaques: [
      { icone: 'grafico', titulo: 'Sinal e parcelas', texto: 'Quanto entrou, quanto falta e quando vence.' },
      { icone: 'documento', titulo: 'Aceite digital', texto: 'A noiva aceita o contrato sem papel.' },
      { icone: 'sino', titulo: 'Filtros por situação', texto: 'Entrada pendente, vence em 3 dias, vencidos e quitados.' },
    ],
    tela: ContratosMock,
  },
  {
    id: 'comercial',
    rotulo: 'Comercial',
    titulo: 'Nenhum orçamento esquecido no WhatsApp.',
    texto:
      'Os pedidos de orçamento viram cards num funil, da prospecção à negociação. O card fica vermelho quando a conversa esfria.',
    itens: ['Leads vindos do WhatsApp', 'Valor em aberto por etapa', 'Alerta de dias sem interação'],
    destaques: [
      { icone: 'moeda', titulo: 'Funil de orçamentos', texto: 'Prospecção, pacote enviado e negociação lado a lado.' },
      { icone: 'cartao', titulo: 'Leads do WhatsApp', texto: 'O pedido que chega na conversa vira card no funil.' },
      { icone: 'sino', titulo: 'Alerta de conversa parada', texto: 'O card fica vermelho quando passa dias sem resposta.' },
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
    destaques: [
      { icone: 'sino', titulo: 'Alerta na hora certa', texto: 'Alergias e restrições aparecem antes do procedimento começar.' },
      { icone: 'documento', titulo: 'Dado protegido', texto: 'Só quem tem permissão abre a anamnese.' },
      { icone: 'check', titulo: 'Sempre atualizada', texto: 'Registro de quem alterou a ficha e quando.' },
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
    destaques: [
      { icone: 'grafico', titulo: 'Previsão de caixa', texto: 'Entradas e saídas das próximas semanas.' },
      { icone: 'moeda', titulo: 'Custos da equipe', texto: 'Custo profissional, operacional e fixo separados.' },
      { icone: 'sino', titulo: 'Atrasos em destaque', texto: 'Valores vencidos aparecem antes do saldo.' },
    ],
    tela: FinanceiroMock,
  },
];

const SETA =
  `inline-flex size-12 items-center justify-center rounded-full border border-gb-line bg-white text-gb-ink hover:bg-gb-wash ${FOCUS}`;

export function Funcionalidades() {
  const [atual, setAtual] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const total = ABAS.length;

  const ir = (i: number, foco = false) => {
    const proximo = (i + total) % total;
    setAtual(proximo);
    if (foco) tabs.current[proximo]?.focus();
  };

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
    <section id="funcionalidades" className="bg-gb-wash py-[120px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Funcionalidades" title="Tudo que o balcão faz no papel, aqui faz sozinho.">
          <p className="m-0 text-lg leading-relaxed text-gb-body">
            Telas do sistema com dados de exemplo.
          </p>
        </SectionHead>

        <div className="flex flex-col gap-10">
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

          <div id={`painel-${aba.id}`} role="tabpanel" aria-labelledby={`aba-${aba.id}`} tabIndex={0} className={`rounded-sm ${FOCUS}`}>
            <Slide titulo={aba.titulo} texto={aba.texto} itens={aba.itens} destaques={aba.destaques}>
              <Tela />
            </Slide>
          </div>
        </div>
      </div>
    </section>
  );
}

export { ABAS as ABAS_FUNCIONALIDADES };
