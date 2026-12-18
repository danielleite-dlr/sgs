import { Tela } from '@/components/Slide';

/** Agenda do dia. Dados fictícios, como no material aprovado. */

interface Bloco {
  /** Posição na grade, em px: cada hora tem 72px de altura. */
  top: number;
  /** Altura em px: 66 para 60 min, 100 para 90 min. */
  altura?: number;
  cliente: string;
  servico: string;
  noiva?: boolean;
}

interface Coluna {
  nome: string;
  inicial: string;
  atendimentos: number;
  avatar: string;
  bloco: string;
  blocos: Bloco[];
}

// Classes estáticas para o Tailwind enxergar cada uma.
const COLUNAS: Coluna[] = [
  {
    nome: 'A Definir',
    inicial: 'AD',
    atendimentos: 4,
    avatar: 'bg-violet-200',
    bloco: 'bg-violet-100',
    blocos: [
      { top: 72, cliente: 'Maria (noiva)', servico: 'Massagem', noiva: true },
      { top: 144, cliente: 'Michele Firmino', servico: 'Maquiagem social' },
      { top: 216, cliente: 'Michele Firmino', servico: 'Penteado social' },
      { top: 432, cliente: 'Emily Eloísa', servico: 'Maquiagem social' },
    ],
  },
  {
    nome: 'Camila',
    inicial: 'C',
    atendimentos: 4,
    avatar: 'bg-blue-200',
    bloco: 'bg-blue-100',
    blocos: [
      { top: 72, cliente: 'Lais Silva', servico: 'Maquiagem madrinha' },
      { top: 144, cliente: 'Jacqueline Cruz', servico: 'Maquiagem madrinha' },
      { top: 216, altura: 100, cliente: 'Maria (noiva)', servico: 'Maquiagem noiva', noiva: true },
      { top: 360, cliente: 'Carolina Monteiro', servico: 'Maquiagem madrinha' },
    ],
  },
  {
    nome: 'Jessica Make',
    inicial: 'JM',
    atendimentos: 1,
    avatar: 'bg-emerald-200',
    bloco: 'bg-emerald-100',
    blocos: [{ top: 144, cliente: 'Josefa Fernandes', servico: 'Maquiagem madrinha' }],
  },
  {
    nome: 'Jessica R.',
    inicial: 'JR',
    atendimentos: 3,
    avatar: 'bg-amber-200',
    bloco: 'bg-amber-100',
    blocos: [
      { top: 72, cliente: 'Josefa Fernandes', servico: 'Penteado madrinha' },
      { top: 216, cliente: 'Luciana Oliveira', servico: 'Penteado madrinha' },
      { top: 288, altura: 100, cliente: 'Maria (noiva)', servico: 'Penteado noiva', noiva: true },
    ],
  },
  {
    nome: 'Josy',
    inicial: 'J',
    atendimentos: 2,
    avatar: 'bg-cyan-200',
    bloco: 'bg-cyan-100',
    blocos: [
      { top: 72, cliente: 'Damares Bessa', servico: 'Penteado madrinha' },
      { top: 144, cliente: 'Luciene Santos', servico: 'Penteado madrinha' },
    ],
  },
  {
    nome: 'Raquel M.',
    inicial: 'RM',
    atendimentos: 3,
    avatar: 'bg-pink-200',
    bloco: 'bg-pink-100',
    blocos: [
      { top: 144, cliente: 'Luciana Oliveira', servico: 'Maquiagem madrinha' },
      { top: 180, cliente: 'Damares Bessa', servico: 'Maquiagem madrinha' },
      { top: 288, cliente: 'Luciene Santos', servico: 'Maquiagem madrinha' },
    ],
  },
  {
    nome: 'Sarah',
    inicial: 'S',
    atendimentos: 4,
    avatar: 'bg-green-200',
    bloco: 'bg-green-100',
    blocos: [
      { top: 0, altura: 100, cliente: 'Lais Silva', servico: 'Penteado madrinha' },
      { top: 144, cliente: 'Jacqueline Cruz', servico: 'Penteado madrinha' },
      { top: 216, cliente: 'Carolina Monteiro', servico: 'Penteado madrinha' },
      { top: 432, cliente: 'Emily Eloísa', servico: 'Penteado social' },
    ],
  },
  {
    nome: 'Dani',
    inicial: 'D',
    atendimentos: 0,
    avatar: 'bg-orange-200',
    bloco: 'bg-orange-100',
    blocos: [],
  },
];

const HORAS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00'];

/** Linha de uma em uma hora: 72px de altura, risco de 1px no fim de cada faixa. */
const GRADE = {
  backgroundImage:
    'repeating-linear-gradient(to bottom, transparent 0, transparent 71px, #EEE8F5 71px, #EEE8F5 72px)',
};

function Selo() {
  return (
    <span className="mt-1 inline-flex items-center gap-[5px] whitespace-nowrap rounded-sm border border-gb-line bg-white px-2 py-[3px] text-[11px] font-semibold text-gb-ink">
      <span className="size-1.5 rounded-full bg-primary" />
      Agendado
    </span>
  );
}

export function AgendaMock({
  largura = 960,
  altura = 470,
  alturaClasse,
}: {
  /** Largura do conteúdo dentro da janela: maior que a janela de propósito, para a tela continuar além da borda. */
  largura?: number;
  altura?: number;
  alturaClasse?: string;
} = {}) {
  return (
    <Tela altura={altura} largura={largura} alturaClasse={alturaClasse}>
      <div className="bg-gb-mock-bg p-5">
        <div className="mb-3.5 flex items-center gap-2.5">
          <span className="text-sm font-bold text-gb-ink">19 dez</span>
          <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white">Dia</span>
          <span className="rounded-sm border border-gb-line px-3 py-1.5 text-xs text-gb-ink">Semana</span>
          <span className="ml-2 rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white">
            + Agendar
          </span>
          <span className="rounded-sm border border-gb-line px-3 py-1.5 text-xs text-gb-ink">
            Bloquear horário
          </span>
        </div>

        <div className="relative flex rounded-md border border-gb-line bg-white">
          <div className="w-[52px] shrink-0 pt-[52px]">
            {HORAS.map((h) => (
              <div
                key={h}
                className="h-[72px] pr-2 pt-1 text-right text-[11px] font-semibold text-gb-subtle"
              >
                {h}
              </div>
            ))}
          </div>
          {COLUNAS.map((c) => (
            <div key={c.nome} className="w-[140px] shrink-0 border-l border-gb-line">
              <div className="flex h-[52px] items-center gap-2 border-b border-gb-line px-2.5">
                <span
                  className={`flex size-6 shrink-0 items-center justify-center rounded-full ${c.avatar} text-[10px] font-bold text-gb-ink`}
                >
                  {c.inicial}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-gb-ink">{c.nome}</div>
                  <div className="text-[10px] text-gb-subtle">{c.atendimentos} atendimentos</div>
                </div>
              </div>
              <div className="relative h-[504px]" style={GRADE}>
                {c.blocos.map((b) => (
                  <div
                    key={`${b.cliente}-${b.top}`}
                    className={`absolute inset-x-1 box-border overflow-hidden rounded-sm border-l-[3px] border-l-primary ${c.bloco} px-2 py-1.5`}
                    style={{ top: b.top, height: b.altura ?? 66 }}
                  >
                    <div className="flex items-center gap-1">
                      <span className="truncate text-[11px] font-bold text-gb-ink">{b.cliente}</span>
                      {b.noiva ? (
                        <span className="shrink-0 rounded-sm bg-primary px-1.5 py-px text-[9px] font-bold uppercase text-white">
                          Noiva
                        </span>
                      ) : null}
                    </div>
                    <div className="overflow-hidden whitespace-nowrap text-[10px] text-gb-subtle">
                      {b.servico}
                    </div>
                    <Selo />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Tela>
  );
}
