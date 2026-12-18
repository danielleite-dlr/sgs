import { Tela } from '@/components/Slide';

/** Lista de contratos de noiva com situação de pagamento. Dados fictícios. */

const FILTROS = ['Todos', 'Entrada pendente', 'Vence em 3 dias', 'Vencidos', 'Quitados'];

const LINHAS = [
  { codigo: 'CT-027', noiva: 'Isabela', evento: '19/04', total: 'R$ 1.900', pago: 'R$ 300', situacao: 'Aguardando aceite' },
  { codigo: 'CT-026', noiva: 'Karina', evento: '17/04', total: 'R$ 2.790', pago: 'R$ 2.790', situacao: 'Quitado' },
  { codigo: 'CT-025', noiva: 'Gabrielly', evento: '17/04', total: 'R$ 2.250', pago: 'R$ 400', situacao: 'Vencido' },
  { codigo: 'CT-024', noiva: 'Vitória', evento: '10/04', total: 'R$ 2.500', pago: 'R$ 1.650', situacao: 'Aguardando aceite' },
  { codigo: 'CT-023', noiva: 'Thamires', evento: '03/04', total: 'R$ 2.250', pago: 'R$ 2.250', situacao: 'Quitado' },
];

const SITUACAO: Record<string, string> = {
  'Aguardando aceite': 'border border-gb-line bg-white text-gb-ink',
  Quitado: 'bg-white text-[#16A34A] border border-[#16A34A]',
  Vencido: 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]',
};

const COLS = 'grid grid-cols-[0.8fr_1fr_0.7fr_0.9fr_0.9fr_1.2fr] items-center gap-2 px-3';

export function ContratosMock() {
  return (
    <Tela altura={400} largura={760}>
      <div className="bg-gb-mock-bg p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="font-display text-[22px] font-semibold text-gb-ink">Contratos</div>
          <span className="rounded-sm bg-primary px-3 py-1.5 text-xs font-semibold text-white">
            + Novo contrato
          </span>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {FILTROS.map((f, i) => (
            <span
              key={f}
              className={
                i === 0
                  ? 'rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white'
                  : 'rounded-full border border-gb-line bg-white px-3 py-1.5 text-xs text-gb-ink'
              }
            >
              {f}
            </span>
          ))}
        </div>

        <div className="rounded-md border border-gb-line bg-white">
          <div className={`${COLS} border-b border-gb-line py-2 text-[10px] font-semibold tracking-[0.06em] text-gb-subtle`}>
            <span>CÓDIGO</span>
            <span>NOIVA</span>
            <span>EVENTO</span>
            <span>TOTAL</span>
            <span>PAGO</span>
            <span>SITUAÇÃO</span>
          </div>
          {LINHAS.map((l, i) => (
            <div key={l.codigo} className={`${COLS} py-2.5 ${i > 0 ? 'border-t border-gb-line' : ''}`}>
              <span className="text-xs font-semibold text-gb-ink">{l.codigo}</span>
              <span className="text-xs text-gb-ink">{l.noiva}</span>
              <span className="text-xs text-gb-body">{l.evento}</span>
              <span className="text-xs text-gb-ink">{l.total}</span>
              <span className="text-xs text-gb-body">{l.pago}</span>
              <span
                className={`inline-flex w-fit items-center whitespace-nowrap rounded-sm px-2 py-[3px] text-[11px] font-semibold ${SITUACAO[l.situacao]}`}
              >
                {l.situacao}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Tela>
  );
}
