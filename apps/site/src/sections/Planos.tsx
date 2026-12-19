import { Icone } from '@/components/Icone';
import { BTN_OUTLINE, BTN_PRIMARY, DIAS_TESTE, H2, OVERLINE, WRAP } from '@/components/ui';

const PLANOS = [
  {
    nome: 'Solo',
    para: 'Para quem atende sozinha',
    itens: ['1 profissional', 'Agenda e ficha da cliente', 'Comanda e caixa'],
    destaque: false,
  },
  {
    nome: 'Studio',
    para: 'Para equipes pequenas',
    itens: ['Até [N] profissionais', 'Tudo do Solo', 'Comissão automática', 'Estoque'],
    destaque: true,
  },
  {
    nome: 'Salão',
    para: 'Para operações com recepção',
    itens: [
      'Profissionais ilimitadas',
      'Tudo do Studio',
      'Noivas e contratos',
      'Relatórios completos',
    ],
    destaque: false,
  },
];

export function Planos() {
  return (
    <section id="planos" className="bg-gb-wash py-[80px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 text-center">
          <div className={OVERLINE}>Planos</div>
          <h2 className={H2}>Escolha pelo tamanho da sua equipe.</h2>
          <p className="m-0 text-lg leading-relaxed text-gb-body">
            Todos começam com {DIAS_TESTE} dias de teste grátis.
          </p>
        </div>

        <div className="flex flex-wrap items-stretch gap-5">
          {PLANOS.map((p) => (
            <article
              key={p.nome}
              className={`box-border flex min-w-0 flex-[1_1_300px] flex-col gap-4 rounded-[20px] bg-white p-8 ${
                p.destaque ? 'border-2 border-primary' : 'border border-gb-line'
              }`}
            >
              {p.destaque ? (
                <span className="self-start rounded-full bg-gb-vivid px-3 py-[5px] text-xs font-semibold text-white">
                  Mais escolhido
                </span>
              ) : (
                <span className="text-xs">&nbsp;</span>
              )}
              <h3 className="m-0 font-display text-[22px] font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink">
                {p.nome}
              </h3>
              <p className="m-0 text-[15px] text-gb-body">{p.para}</p>
              <div className="font-display text-gb-ink">
                <span className="text-4xl font-semibold tracking-[-0.03em]">R$ [preço]</span>
                <span className="text-[15px] text-gb-body"> /mês</span>
              </div>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {p.itens.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[15px] leading-normal text-gb-body"
                  >
                    <Icone nome="check" size={18} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex pt-2">
                <a href="#comecar" className={`${p.destaque ? BTN_PRIMARY : BTN_OUTLINE} w-full`}>
                  Começar teste grátis
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
