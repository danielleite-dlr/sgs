import { CARD, H3, SectionHead, WRAP } from './ui';

const STEPS = [
  {
    title: 'Crie a conta',
    text: 'Cadastre o studio, os serviços com preço e duração e as profissionais da equipe.',
  },
  {
    title: 'Traga sua agenda',
    text: 'Importe os clientes e os horários já marcados. Nossa equipe pode fazer isso com você.',
  },
  {
    title: 'Atenda e receba',
    text: 'Marque, abra a comanda, receba no Pix ou no cartão e feche o caixa no fim do dia.',
  },
];

export function LandingSteps() {
  return (
    <section className="pb-[clamp(56px,8vw,96px)]">
      <div className={WRAP}>
        <SectionHead
          overline="Como começar"
          title="Seu studio rodando no Gestor Beauty em três passos"
        />
        <div className="grid gap-4 min-[861px]:grid-cols-3">
          {STEPS.map((s, i) => (
            <article key={s.title} className={`${CARD} grid content-start gap-2.5 p-7`}>
              <span className="grid size-9 place-items-center rounded-md border border-primary-100 bg-primary-50 font-serif text-base font-semibold tabular-nums text-primary">
                {i + 1}
              </span>
              <h3 className={H3}>{s.title}</h3>
              <p className="text-neutral-600">{s.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
