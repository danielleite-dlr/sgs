import { BTN_PRIMARY, SectionHead, WRAP } from '@/components/ui';

const PASSOS = [
  { n: '01', titulo: 'Cadastre serviços e equipe', texto: 'Preço, duração e comissão de cada profissional.' },
  { n: '02', titulo: 'Abra a agenda', texto: 'Marque os horários e veja a ocupação de cada cadeira.' },
  { n: '03', titulo: 'Feche o dia', texto: 'A comanda fechada atualiza caixa, comissão e estoque.' },
];

export function Passos() {
  return (
    <section className="bg-gb-wash py-[80px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Como começar" title="Em uma tarde o salão está rodando." />
        <div className="flex flex-wrap gap-10">
          {PASSOS.map((p) => (
            <div key={p.n} className="flex min-w-0 flex-[1_1_260px] flex-col gap-2.5">
              <div className="flex size-11 items-center justify-center rounded-lg bg-primary font-display text-[15px] font-semibold text-white">
                {p.n}
              </div>
              <h3 className="m-0 font-display text-xl font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink">
                {p.titulo}
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-gb-body">{p.texto}</p>
            </div>
          ))}
        </div>
        <div className="flex justify-center">
          <a href="#teste" className={BTN_PRIMARY}>
            Começar teste grátis
          </a>
        </div>
      </div>
    </section>
  );
}
