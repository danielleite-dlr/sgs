import { FotoRecortada } from '@/components/FotoRecortada';
import { SectionHead, WRAP } from '@/components/ui';
import esmalteria from '@/assets/img/esmalteria.jpg';
import estetica from '@/assets/img/estetica.jpg';
import noiva from '@/assets/img/noiva.jpg';
import salao from '@/assets/img/salao.jpg';

const SEGMENTOS = [
  {
    titulo: 'Salão de beleza',
    texto: 'Várias profissionais na mesma agenda, comissão por serviço.',
    foto: salao,
    alt: 'Profissional fazendo escova em cliente',
    canto: 'top-right' as const,
    cor: '#A855F7',
    posicao: '60% 40%',
  },
  {
    titulo: 'Clínica de estética',
    texto: 'Sessões, ficha clínica e anamnese.',
    foto: estetica,
    alt: 'Esteticista em atendimento facial',
    canto: 'bottom-left' as const,
    cor: '#E9D5FF',
    posicao: 'center',
  },
  {
    titulo: 'Esmalteria',
    texto: 'Atendimentos curtos e caixa que fecha rápido.',
    foto: esmalteria,
    alt: 'Mãos com esmaltação em gel',
    canto: 'bottom-left' as const,
    cor: '#7E22CE',
    posicao: '60% 40%',
  },
  {
    titulo: 'Studio de noivas',
    texto: 'Grupo, prova, contrato e sinal.',
    foto: noiva,
    alt: 'Noiva sendo maquiada',
    canto: 'top-right' as const,
    cor: '#A855F7',
    posicao: '60% 30%',
  },
];

export function Segmentos() {
  return (
    <section id="segmentos" className="py-[120px]">
      <div className={`${WRAP} flex flex-col gap-12`}>
        <SectionHead overline="Para quem é" title="Cada negócio de beleza tem seu ritmo." />
        <div className="flex flex-wrap gap-4">
          {SEGMENTOS.map((s) => (
            <div key={s.titulo} className="flex min-w-0 flex-[1_1_230px] flex-col gap-2.5">
              <div className="mb-[22px]">
                <FotoRecortada
                  src={s.foto}
                  alt={s.alt}
                  canto={s.canto}
                  cor={s.cor}
                  posicao={s.posicao}
                />
              </div>
              <h3 className="m-0 font-display text-[19px] font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink">
                {s.titulo}
              </h3>
              <p className="m-0 text-[15px] leading-relaxed text-gb-body">{s.texto}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
