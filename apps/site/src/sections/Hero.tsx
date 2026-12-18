import { BTN_OUTLINE, BTN_PRIMARY, H1, WRAP } from '@/components/ui';
import { PainelMock } from './mocks/PainelMock';

export function Hero() {
  return (
    <section className="pb-24 pt-28">
      <div className={`${WRAP} flex flex-col gap-16`}>
        <div className="mx-auto flex max-w-[760px] flex-col items-center gap-6 text-center">
          <span className="rounded-full bg-gb-lilac px-3.5 py-2 text-sm font-medium text-primary">
            Para salão, estética e esmalteria
          </span>
          <h1 className={H1}>
            Agenda cheia e <span className="text-primary">caixa batendo</span> no fim do dia.
          </h1>
          <p className="m-0 max-w-[560px] text-[19px] leading-relaxed text-gb-body">
            Agenda, comanda, comissão e financeiro do seu negócio de beleza num lugar só.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="#teste" className={BTN_PRIMARY}>
              Testar grátis por [X] dias
            </a>
            <a href="#funcionalidades" className={BTN_OUTLINE}>
              Ver como funciona
            </a>
          </div>
        </div>
        <PainelMock />
      </div>
    </section>
  );
}
