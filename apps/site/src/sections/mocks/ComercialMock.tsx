import { Tela } from '@/components/Slide';

/** Funil comercial. Dados fictícios. */

interface Card {
  nome: string;
  valor: string;
  dias: number;
  whatsapp?: boolean;
}

const COLUNAS: { etapa: string; total: string; cards: Card[] }[] = [
  {
    etapa: 'Prospecção',
    total: 'R$ 52.400',
    cards: [
      { nome: 'Marina Leite', valor: 'R$ 1.200', dias: 15 },
      { nome: 'Adriana', valor: 'R$ 1.200', dias: 9, whatsapp: true },
    ],
  },
  {
    etapa: 'Pacote enviado',
    total: 'R$ 31.900',
    cards: [
      { nome: 'Paula Diniz', valor: 'R$ 1.800', dias: 6, whatsapp: true },
      { nome: 'Laura Ribeiro', valor: 'R$ 1.200', dias: 12 },
    ],
  },
  {
    etapa: 'Negociação',
    total: 'R$ 18.000',
    cards: [
      { nome: 'Bianca', valor: 'R$ 2.400', dias: 3, whatsapp: true },
      { nome: 'Camila', valor: 'R$ 1.400', dias: 5 },
    ],
  },
];

export function ComercialMock() {
  return (
    <Tela altura={470} largura={760}>
      <div className="bg-gb-mock-bg p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="font-display text-[22px] font-semibold text-gb-ink">Pipeline comercial</div>
            <span className="rounded-sm bg-gb-lilac px-2 py-1 text-[11px] font-semibold text-primary">
              Em aberto: R$ 102.300
            </span>
          </div>
          <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white">
            + Novo registro
          </span>
        </div>

        <div className="flex gap-3">
          {COLUNAS.map((col) => (
            <div key={col.etapa} className="flex-1 rounded-md border border-gb-line bg-white p-3">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-gb-ink">{col.etapa}</span>
                <span className="text-[11px] font-semibold text-gb-subtle">{col.total}</span>
              </div>
              <div className="flex flex-col gap-2">
                {col.cards.map((c) => (
                  <div key={c.nome} className="rounded-md border border-[#FECACA] bg-white p-2.5">
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-sm bg-gb-lilac px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                        Pacote de Noiva
                      </span>
                      {c.whatsapp ? (
                        <span className="rounded-sm bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A34A]">
                          WhatsApp
                        </span>
                      ) : null}
                    </div>
                    <div className="text-sm font-bold text-gb-ink">{c.nome}</div>
                    <div className="text-[11px] text-gb-subtle">Evento 12/09/2027</div>
                    <div className="mt-1 flex items-center justify-between">
                      <span className="text-[13px] font-bold text-gb-ink">{c.valor}</span>
                      <span className="text-[10px] font-semibold text-[#DC2626]">
                        {c.dias} dias sem interação
                      </span>
                    </div>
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
