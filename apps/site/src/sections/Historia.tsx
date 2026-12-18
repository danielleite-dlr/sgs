import { FotoRecortada } from '@/components/FotoRecortada';
import { OVERLINE, H2, WRAP } from '@/components/ui';
import equipe from '@/assets/img/equipe.jpg';
import pinceis from '@/assets/img/pinceis.jpg';
import recepcao from '@/assets/img/recepcao.jpg';

export function Historia() {
  return (
    <section className="pb-[120px]">
      <div className={`${WRAP} flex flex-wrap items-center gap-14`}>
        <div className="flex min-w-0 flex-[1_1_420px] items-end gap-5">
          <div className="min-w-0 flex-[1.4]">
            <FotoRecortada
              src={equipe}
              alt="Equipe do studio reunida no salão"
              canto="bottom-left"
              cor="#E9D5FF"
              posicao="center 30%"
              largura={420}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <FotoRecortada
              src={pinceis}
              alt="Detalhe de pincel de maquiagem"
              canto="bottom-right"
              cor="#7E22CE"
              largura={240}
            />
            <FotoRecortada
              src={recepcao}
              alt="Recepção com cliente chegando"
              canto="top-right"
              cor="#A855F7"
              posicao="65% center"
              largura={240}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-[18px]">
          <div className={OVERLINE}>Nossa história</div>
          <h2 className={H2}>Nasceu dentro de um studio de beleza de verdade.</h2>
          <p className="m-0 text-[17px] leading-[1.65] text-gb-body">
            O Gestor Beauty foi construído na rotina de um studio de noivas em Osasco, com dezenas
            de profissionais, casamentos todo fim de semana e contrato para acompanhar. Cada tela
            resolve um problema que a equipe tinha no papel.
          </p>
          <p className="m-0 text-[17px] leading-[1.65] text-gb-body">
            Por isso ele entende comanda com duas profissionais, noiva com sete madrinhas e sinal
            pago em três vezes.
          </p>
        </div>
      </div>
    </section>
  );
}
