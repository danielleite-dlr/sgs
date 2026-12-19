import { BTN_OUTLINE, BTN_PRIMARY, DIAS_TESTE, H1, LEAD, WRAP } from '@/components/ui';
import tabletCelular from '@/assets/img/tablet-celular.webp';

/**
 * Duas colunas: a promessa à esquerda, o produto à direita.
 *
 * A tela da direita é uma foto do sistema em tablet e celular, no lugar do mock em
 * HTML que ficava aqui: mostra de uma vez a agenda do dia (tablet) e o caixa com os
 * próximos atendimentos (celular), e deixa claro que roda nos dois.
 *
 * As colunas empilham sozinhas no celular pelo `flex-wrap` — a da esquerda pede 400px
 * e a da direita 480px, então abaixo de ~900px elas quebram.
 *
 * A imagem é a primeira coisa visível da página: carrega sem `lazy` e com as dimensões
 * declaradas, para não empurrar o texto quando chega.
 */
export function Hero() {
  return (
    <section className="overflow-hidden pb-10 pt-8">
      <div className={`${WRAP} flex flex-wrap items-center gap-12`}>
        <div className="flex min-w-0 max-w-[520px] flex-[1_1_400px] flex-col items-start gap-[22px]">
          <span className="rounded-full bg-gb-lilac px-3.5 py-2 text-sm font-medium text-primary">
            Para salão, estética e esmalteria
          </span>
          <h1 className={H1}>
            Agenda cheia e <span className="text-primary">caixa batendo</span> no fim do dia.
          </h1>
          <p className={`${LEAD} max-w-[460px]`}>
            Agenda, comanda, comissão e financeiro do seu negócio de beleza num lugar só.
          </p>
          <div className="flex flex-wrap gap-3">
            <a href="#comecar" className={BTN_PRIMARY}>
              Testar grátis por {DIAS_TESTE} dias
            </a>
            <a href="#funcionalidades" className={BTN_OUTLINE}>
              Ver como funciona
            </a>
          </div>
        </div>

        <div className="flex min-w-0 flex-[1.3_1_480px] justify-center">
          <img
            src={tabletCelular}
            alt="Tablet com a agenda do Gestor Beauty e celular com o caixa do dia e os próximos atendimentos"
            width={1200}
            height={1039}
            fetchPriority="high"
            className="block h-auto w-full max-w-[560px]"
          />
        </div>
      </div>
    </section>
  );
}
