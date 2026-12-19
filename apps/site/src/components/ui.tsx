import type { ReactNode } from 'react';

/**
 * Classes compartilhadas pelas seções do site, tiradas do material aprovado
 * (`.planning/phases/15-site-institucional/referencia/`). Só tokens do
 * `tailwind.config.ts`: a paleta da marca vem do preset, os tons `gb-*` são do site.
 */
export const WRAP = 'mx-auto w-full max-w-[1200px] px-6';

/**
 * "Entrar" vai para /login no próprio host; o nginx redireciona para onde o sistema
 * mora (hoje sgs.*, ver infra/nginx/gestorbeauty-site.conf). Assim o site não carrega
 * o domínio do sistema dentro do build e nada precisa ser recompilado no 15-12.
 */
export const URL_LOGIN = '/login';

/**
 * Duração do teste grátis. Fica aqui porque aparece no herói, no bloco escuro do
 * fim, no formulário e nos planos: é decisão comercial, muda num lugar só.
 */
export const DIAS_TESTE = 7;

/** O material não define foco visível; sem isso ninguém navega a página pelo teclado. */
export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';

const BTN =
  `inline-flex min-h-[52px] items-center justify-center whitespace-nowrap rounded-xl border-2 px-[26px] text-base font-semibold no-underline transition-colors motion-reduce:transition-none ${FOCUS}`;

/** Roxo: ação principal dentro da página. */
export const BTN_PRIMARY = `${BTN} border-primary bg-primary text-white hover:bg-primary-600 hover:border-primary-600`;
/** Roxo escuro: "Testar grátis" do topo. */
export const BTN_INK = `${BTN} border-gb-ink bg-gb-ink text-white hover:bg-primary-800 hover:border-primary-800`;
/** Contorno claro: ação secundária sobre fundo branco. */
export const BTN_OUTLINE = `${BTN} border-gb-line bg-white text-gb-ink hover:bg-gb-wash`;
/** Roxo vivo: ação principal sobre o bloco escuro do fim da página. */
export const BTN_VIVID = `${BTN} border-gb-vivid bg-gb-vivid text-white hover:bg-primary hover:border-primary`;
/** Contorno sobre fundo escuro. */
export const BTN_ON_DARK = `${BTN} border-gb-dark-line bg-transparent text-white hover:bg-white/10`;

// Tamanho do material da hero nova (18/12): volta a crescer porque a tela da direita
// deixou de sangrar até a borda e virou foto centrada de 560px.
export const H1 =
  'm-0 font-display text-[clamp(2.3rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink';
export const H2 =
  'm-0 font-display text-[clamp(2rem,4vw,2.6rem)] font-bold leading-[1.1] tracking-[-0.03em] text-gb-ink';
export const H3 = 'font-display text-lg font-semibold text-gb-ink';
export const OVERLINE =
  'text-[13px] font-bold uppercase tracking-[0.1em] text-primary';
export const LEAD = 'm-0 text-lg leading-relaxed text-gb-body';
export const SECTION = 'py-[80px]';
export const CARD = 'rounded-2xl border border-gb-line bg-white';

export function SectionHead({
  overline,
  title,
  children,
  className = '',
}: {
  overline?: string;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex max-w-[640px] flex-col gap-4 ${className}`}>
      {overline ? <div className={OVERLINE}>{overline}</div> : null}
      <h2 className={H2}>{title}</h2>
      {children}
    </div>
  );
}

/** Símbolo da marca, desenhado em curvas como no material aprovado. */
export function Simbolo({ size = 32, color = '#7E22CE' }: { size?: number; color?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      aria-hidden="true"
      className="block shrink-0"
    >
      <path
        d="M22 8 H78 A12 12 0 0 1 90 20 V80 A12 12 0 0 1 78 92 H53 L10 56 V20 A12 12 0 0 1 22 8 Z M27 23 H74 V76 H54 V48 H27 Z"
        fill={color}
        fillRule="evenodd"
        stroke={color}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Marca completa: símbolo + "gestor beauty". */
export function Marca({
  size = 32,
  textSize = 'text-xl',
  tone = 'claro',
}: {
  size?: number;
  textSize?: string;
  tone?: 'claro' | 'escuro';
}) {
  const simbolo = tone === 'claro' ? '#7E22CE' : '#A855F7';
  const gestor = tone === 'claro' ? 'text-gb-ink' : 'text-white';
  const beauty = tone === 'claro' ? 'text-primary' : 'text-primary-300';
  return (
    <a
      href="#topo"
      aria-label="Gestor Beauty, início"
      className={`flex items-center gap-[9px] no-underline ${FOCUS} rounded-sm`}
    >
      <Simbolo size={size} color={simbolo} />
      <span
        className={`whitespace-nowrap font-display ${textSize} font-bold tracking-[-0.03em] ${gestor}`}
      >
        gestor<span className={`font-normal ${beauty}`}>beauty</span>
      </span>
    </a>
  );
}
