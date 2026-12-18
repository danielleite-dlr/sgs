import { Tela } from '@/components/Slide';

/** Previsão de caixa das próximas semanas. Dados fictícios. */

const KPIS = [
  { rotulo: 'ENTRADAS PREVISTAS', valor: 'R$ 18.400', nota: '', cor: 'text-[#16A34A]' },
  {
    rotulo: 'SAÍDAS PREVISTAS',
    valor: 'R$ 6.300',
    nota: 'Custo profissional · operacional · fixo',
    cor: 'text-[#EA580C]',
  },
  { rotulo: 'SALDO PREVISTO', valor: 'R$ 12.100', nota: '', cor: 'text-gb-ink' },
];

const SEMANAS = [
  { rotulo: 'sem. 1', entrada: 150, saida: 50 },
  { rotulo: 'sem. 2', entrada: 90, saida: 40 },
  { rotulo: 'sem. 3', entrada: 60, saida: 30 },
  { rotulo: 'sem. 4', entrada: 40, saida: 20 },
  { rotulo: 'sem. 5', entrada: 30, saida: 10 },
];

export function FinanceiroMock() {
  return (
    <Tela altura={400} largura={700}>
      <div className="bg-gb-mock-bg p-5">
        <div className="mb-3 flex items-baseline gap-2.5">
          <div className="font-display text-[22px] font-semibold text-gb-ink">Previsão de caixa</div>
          <span className="text-[11px] text-gb-subtle">próximas 5 semanas</span>
        </div>

        <div className="mb-3.5 flex rounded-lg border border-gb-line bg-white">
          {KPIS.map((k, i) => (
            <div key={k.rotulo} className={`flex-1 px-4 py-3.5 ${i > 0 ? 'border-l border-gb-line' : ''}`}>
              <div className="text-[10px] font-semibold tracking-[0.06em] text-gb-subtle">
                {k.rotulo}
              </div>
              <div className={`my-1 font-display text-[22px] font-semibold ${k.cor}`}>{k.valor}</div>
              {k.nota ? <div className="text-[11px] text-gb-subtle">{k.nota}</div> : null}
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-gb-line bg-white p-4">
          <div className="flex h-[170px] items-end justify-between gap-4 px-2">
            {SEMANAS.map((s) => (
              <div key={s.rotulo} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-[150px] w-full items-end justify-center gap-1.5">
                  <div
                    className="w-5 rounded-t-sm bg-[#16A34A]"
                    style={{ height: s.entrada }}
                    aria-hidden="true"
                  />
                  <div
                    className="w-5 rounded-t-sm bg-[#EA580C]"
                    style={{ height: s.saida }}
                    aria-hidden="true"
                  />
                </div>
                <span className="text-[11px] text-gb-subtle">{s.rotulo}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 border-t border-gb-line pt-3">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-gb-body">
              <span className="size-2.5 rounded-sm bg-[#16A34A]" />
              Entradas
            </span>
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-gb-body">
              <span className="size-2.5 rounded-sm bg-[#EA580C]" />
              Saídas
            </span>
          </div>
        </div>
      </div>
    </Tela>
  );
}
