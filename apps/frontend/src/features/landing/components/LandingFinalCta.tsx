import { BTN_LG, BTN_OUTLINE, BTN_PRIMARY, H2, LEAD, WRAP } from './ui';

export function LandingFinalCta() {
  return (
    <section id="comecar" className="border-t border-primary-100 bg-primary-50">
      <div
        className={`${WRAP} grid items-center gap-8 py-[clamp(56px,8vw,96px)] min-[821px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]`}
      >
        <div className="grid gap-3.5">
          <h2 className={H2}>Deixe o caderno de lado e comece hoje</h2>
          <p className={LEAD}>
            Teste o Gestor Beauty no seu studio. A nossa equipe acompanha a configuração com você.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 min-[821px]:justify-end">
          <a href="#comecar" className={`${BTN_PRIMARY} ${BTN_LG}`}>
            Começar teste grátis
          </a>
          <a href="#comecar" className={`${BTN_OUTLINE} ${BTN_LG}`}>
            Falar com a equipe
          </a>
        </div>
      </div>
    </section>
  );
}
