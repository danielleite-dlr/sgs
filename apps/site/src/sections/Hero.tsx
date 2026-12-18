import { BTN_OUTLINE, BTN_PRIMARY, H1 } from '@/components/ui';
import { AgendaMock } from './mocks/AgendaMock';

/**
 * Duas colunas: a promessa à esquerda, a tela do sistema à direita, cortada na borda
 * — a tela é mais larga que a coluna de propósito, para dar a sensação de continuar.
 * No celular as colunas empilham e a tela vai para baixo do texto.
 *
 * Da coluna da tela para a direita não há margem: ela vai até a borda da janela, de
 * propósito. O texto continua alinhado com as outras seções porque o recuo da esquerda
 * repete a conta do WRAP (max-w 1200 centrado + 24px de respiro).
 *
 * A tela é a agenda, e não o painel: é nela que o sistema se explica sozinho em dois
 * segundos (equipe em colunas, dia cheio), que é o que a visitante quer ver.
 * A coluna de texto é estreita de propósito, para a tela ficar com a maior metade.
 */
export function Hero() {
  return (
    <section className="overflow-hidden pb-24 pt-14">
      <div
        className="grid w-full items-center gap-10 px-6 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-14 lg:pl-[max(1.5rem,calc((100%-1200px)/2+1.5rem))] lg:pr-0"
      >
        <div className="flex flex-col items-start gap-5">
          <span className="rounded-full bg-gb-lilac px-3.5 py-2 text-sm font-medium text-primary">
            Para salão, estética e esmalteria
          </span>
          <h1 className={H1}>
            Agenda cheia e <span className="text-primary">caixa batendo</span> no fim do dia.
          </h1>
          <p className="m-0 max-w-[420px] text-[17px] leading-relaxed text-gb-body">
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
          <AgendaMock largura={1180} alturaClasse="h-[320px] sm:h-[430px] lg:h-[600px]" />
        </div>
      </div>
    </section>
  );
}
