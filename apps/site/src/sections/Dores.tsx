import { WRAP } from '@/components/ui';

const DORES = [
  { titulo: 'Agenda no caderno', texto: 'Encaixe por cima de encaixe.' },
  { titulo: 'Comissão na calculadora', texto: 'Comanda por comanda, todo fim de mês.' },
  { titulo: 'Cliente que falta', texto: 'E o horário fica vazio.' },
  { titulo: 'Caixa que não bate', texto: 'Ninguém sabe quanto sobrou.' },
];

/**
 * O respiro de baixo é metade do das outras seções: logo abaixo vem a faixa de
 * Funcionalidades, que já tem o respiro interno dela no topo — somados, os dois
 * deixavam um vazio grande demais entre o fim desta lista e o conteúdo da faixa.
 */
export function Dores() {
  return (
    <section className="pb-[40px]">
      <div className={`${WRAP} flex flex-col gap-10`}>
        <h2 className="m-0 max-w-[640px] font-display text-[clamp(1.4rem,2.6vw,1.75rem)] font-semibold leading-[1.3] tracking-[-0.02em] text-gb-ink">
          O atendimento é bom. A gestão é que cansa.
        </h2>
        <div className="flex flex-wrap gap-8">
          {DORES.map((d) => (
            <div key={d.titulo} className="flex min-w-0 flex-[1_1_220px] flex-col gap-1.5">
              <div className="font-display text-lg font-semibold text-gb-ink">{d.titulo}</div>
              <div className="text-[15px] leading-relaxed text-gb-body">{d.texto}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
