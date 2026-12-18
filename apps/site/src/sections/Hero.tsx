import { BTN_OUTLINE, BTN_PRIMARY, H1, WRAP } from '@/components/ui';
import { PainelMock } from './mocks/PainelMock';

/**
 * Duas colunas: a promessa à esquerda, a tela do sistema à direita, cortada na borda
 * — a tela é mais larga que a coluna de propósito, para dar a sensação de continuar.
 * No celular as colunas empilham e a tela vai para baixo do texto.
 */
export function Hero() {
  return (
    <section className="pb-24 pt-14">
      <div
        className={`${WRAP} grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]`}
      >
        <div className="flex max-w-[560px] flex-col items-start gap-6">
          <span className="rounded-full bg-gb-lilac px-3.5 py-2 text-sm font-medium text-primary">
            Para salão, estética e esmalteria
          </span>
          <h1 className={H1}>
            Agenda cheia e <span className="text-primary">caixa batendo</span> no fim do dia.
          </h1>
          <p className="m-0 max-w-[460px] text-[19px] leading-relaxed text-gb-body">
            Agenda, comanda, comissão e financeiro do seu negócio de beleza num lugar só.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#teste" className={BTN_PRIMARY}>
              Testar grátis por [X] dias
            </a>
            <a href="#funcionalidades" className={BTN_OUTLINE}>
              Ver como funciona
            </a>
          </div>
        </div>

        <div className="min-w-0">
          <PainelMock alturaClasse="h-[300px] sm:h-[400px] lg:h-[470px]" />
        </div>
      </div>
    </section>
  );
}
