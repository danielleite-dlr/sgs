import { Tela } from '@/components/Slide';

/** Agenda do dia. Dados fictícios, como no material aprovado. */

interface Bloco {
  top: number;
  cliente: string;
  servico: string;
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
    nome: 'Camila',
    inicial: 'C',
    atendimentos: 2,
    avatar: 'bg-blue-200',
    bloco: 'bg-blue-100',
    blocos: [
      { top: 75, cliente: 'Mariana Costa', servico: 'Maquiagem social' },
      { top: 219, cliente: 'Ana Souza', servico: 'Maquiagem madrinha' },
    ],
  },
  {
    nome: 'Jessica R.',
    inicial: 'JR',
    atendimentos: 2,
    avatar: 'bg-amber-200',
    bloco: 'bg-amber-100',
    blocos: [
      { top: 147, cliente: 'Beatriz Alves', servico: 'Penteado madrinha' },
      { top: 219, cliente: 'Lia Martins', servico: 'Penteado social' },
    ],
  },
  {
    nome: 'Raquel M.',
    inicial: 'RM',
    atendimentos: 2,
    avatar: 'bg-pink-200',
    bloco: 'bg-pink-100',
    blocos: [
      { top: 147, cliente: 'Fernanda Lima', servico: 'Escova' },
      { top: 219, cliente: 'Rita Gomes', servico: 'Maquiagem madrinha' },
    ],
  },
  {
    nome: 'Sarah',
    inicial: 'S',
    atendimentos: 1,
    avatar: 'bg-green-200',
    bloco: 'bg-green-100',
    blocos: [{ top: 147, cliente: 'Paula Rocha', servico: 'Penteado madrinha' }],
  },
  {
    nome: 'Josy',
    inicial: 'J',
    atendimentos: 1,
    avatar: 'bg-cyan-200',
    bloco: 'bg-cyan-100',
    blocos: [{ top: 75, cliente: 'Clara Dias', servico: 'Esmaltação gel' }],
  },
  {
    nome: 'Karol',
    inicial: 'K',
    atendimentos: 0,
    avatar: 'bg-orange-200',
    bloco: 'bg-orange-100',
    blocos: [],
  },
];

const HORAS = ['14:00', '15:00', '16:00', '17:00', '18:00'];

/** Linha de uma em uma hora: 72px de altura, risco de 1px no fim de cada faixa. */
const GRADE = {
  backgroundImage:
    'repeating-linear-gradient(to bottom, transparent 0, transparent 71px, #EEE8F5 71px, #EEE8F5 72px)',
};

function Selo() {
  return (
    <div className="mt-1">
      <span className="inline-flex items-center gap-[5px] whitespace-nowrap rounded-sm border border-gb-line bg-white px-2 py-[3px] text-[11px] font-semibold text-gb-ink">
        <span className="size-1.5 rounded-full bg-primary" />
        Agendado
      </span>
    </div>
  );
}

export function AgendaMock() {
  return (
    <Tela altura={470} largura={960}>
      <div className="bg-gb-mock-bg p-5">
        <div className="mb-3.5 flex items-center gap-2.5">
          <span className="text-sm font-bold text-gb-ink">18 dez</span>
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
                  className={`flex size-6 items-center justify-center rounded-full ${c.avatar} text-[10px] font-bold text-gb-ink`}
                >
                  {c.inicial}
                </span>
                <div>
                  <div className="text-xs font-semibold text-gb-ink">{c.nome}</div>
                  <div className="text-[10px] text-gb-subtle">{c.atendimentos} atendimentos</div>
                </div>
              </div>
              <div className="relative h-[360px]" style={GRADE}>
                {c.blocos.map((b) => (
                  <div
                    key={b.cliente}
                    className={`absolute inset-x-1 box-border h-[66px] rounded-sm border-l-[3px] border-l-primary ${c.bloco} px-2 py-1.5`}
                    style={{ top: b.top }}
                  >
                    <div className="truncate text-[11px] font-bold text-gb-ink">{b.cliente}</div>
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
