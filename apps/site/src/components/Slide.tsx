import type { ReactNode } from 'react';
import { Icone, type NomeIcone } from './Icone';
import { BTN_PRIMARY } from './ui';

export interface Destaque {
  icone: NomeIcone;
  titulo: string;
  texto: string;
}

export interface SlideProps {
  titulo: string;
  texto: string;
  itens: string[];
  destaques: Destaque[];
  children: ReactNode;
}

/** Estrutura comum dos slides de funcionalidade: texto + tela de exemplo + 3 destaques. */
export function Slide({ titulo, texto, itens, destaques, children }: SlideProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-12">
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <h3 className="m-0 font-display text-[clamp(1.6rem,3vw,2.1rem)] font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink">
            {titulo}
          </h3>
          <p className="m-0 text-[17px] leading-[1.65] text-gb-body">{texto}</p>
          <ul className="m-0 mt-1 flex list-none flex-col gap-2.5 p-0">
            {itens.map((item) => (
              <li key={item} className="flex gap-2.5 text-base leading-normal text-gb-body">
                <Icone nome="check" size={20} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex">
            <a href="#teste" className={BTN_PRIMARY}>
              Testar grátis
            </a>
          </div>
        </div>
        <div className="min-w-0 flex-[1.6_1_520px]">{children}</div>
      </div>
      <div className="mt-12 flex flex-wrap gap-10 border-t border-gb-line pt-12">
        {destaques.map((d) => (
          <div key={d.titulo} className="flex min-w-0 flex-[1_1_240px] flex-col gap-2.5">
            <div className="flex size-11 items-center justify-center rounded-lg bg-gb-lilac">
              <Icone nome={d.icone} />
            </div>
            <h4 className="m-0 font-display text-lg font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink">
              {d.titulo}
            </h4>
            <p className="m-0 text-[15px] leading-relaxed text-gb-body">{d.texto}</p>
          </div>
        ))}
      </div>
    </>
  );
}

/** Moldura das telas de exemplo: barra de janela + conteúdo recortado. */
export function Tela({
  altura,
  largura,
  alturaClasse,
  children,
}: {
  altura: number;
  largura: number;
  /** Altura por breakpoint, quando a janela precisa encolher no celular. Vence `altura`. */
  alturaClasse?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="img"
      aria-label="Tela do Gestor Beauty"
      className="w-full overflow-hidden rounded-2xl border border-gb-line bg-white shadow-hero"
    >
      <div className="flex h-9 items-center gap-[7px] border-b border-gb-line bg-gb-wash px-4">
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
        <span className="size-[9px] rounded-full bg-gb-mock-dot" />
      </div>
      <div className={`overflow-hidden ${alturaClasse ?? ''}`} style={alturaClasse ? undefined : { height: altura }}>
        <div style={{ width: largura }}>{children}</div>
      </div>
    </div>
  );
}
