import { BTN_ON_DARK, BTN_VIVID, DIAS_TESTE, WRAP } from '@/components/ui';

export function CtaTeste() {
  return (
    <section id="teste" className="pb-[80px]">
      <div className={WRAP}>
        <div className="flex flex-col items-center gap-5 rounded-3xl bg-gb-ink px-8 py-[72px] text-center">
          <h2 className="m-0 font-display text-[clamp(2rem,4vw,2.6rem)] font-bold leading-[1.1] tracking-[-0.03em] text-white">
            Teste no seu salão <span className="text-primary-300">antes de decidir.</span>
          </h2>
          <p className="m-0 text-lg text-gb-on-dark">
            {DIAS_TESTE} dias grátis com todas as funcionalidades.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <a href="#comecar" className={BTN_VIVID}>
              Começar agora
            </a>
            <a href="#contato" className={BTN_ON_DARK}>
              Falar com a gente
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
