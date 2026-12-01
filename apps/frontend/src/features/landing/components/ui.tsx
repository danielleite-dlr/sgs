import type { ReactNode } from 'react';
import logoUrl from '@/assets/marca/logo-horizontal-principal.svg';

/** Classes compartilhadas pelas seções da landing (só tokens do tailwind.config.ts). */
export const WRAP = 'mx-auto w-full max-w-[1160px] px-4 md:px-8';
export const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2';
const BTN = `inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent px-5 text-[0.95rem] font-semibold leading-none no-underline transition-colors motion-reduce:transition-none ${FOCUS}`;
export const BTN_PRIMARY = `${BTN} bg-primary text-white hover:bg-primary-600`;
export const BTN_OUTLINE = `${BTN} border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100`;
export const BTN_LG = 'min-h-[52px] px-[26px] text-base';
export const OVERLINE = 'text-xs font-semibold uppercase tracking-[0.06em] text-primary';
export const LEAD = 'max-w-[60ch] text-[1.08rem] text-neutral-600';
export const SECTION = 'py-[clamp(56px,8vw,96px)]';
export const CARD = 'rounded-lg border border-neutral-200 bg-white shadow-sm';
export const H2 =
  'font-serif text-[clamp(1.65rem,3vw,2.3rem)] font-semibold leading-[1.18] tracking-[-0.015em] text-neutral-800 [text-wrap:balance]';
export const H3 =
  'font-serif text-[1.2rem] font-semibold leading-[1.3] tracking-[-0.01em] text-neutral-800';
export const LINK_ARROW = `inline-flex min-h-11 items-center gap-1.5 text-[0.95rem] font-semibold text-primary no-underline hover:underline ${FOCUS} rounded-sm`;

export function SectionHead({
  overline,
  title,
  children,
  className = '',
}: {
  overline: string;
  title: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`mb-10 grid max-w-[720px] gap-3 ${className}`}>
      <span className={OVERLINE}>{overline}</span>
      <h2 className={H2}>{title}</h2>
      {children}
    </div>
  );
}

export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className="m-0 grid list-none gap-1.5 p-0 text-[0.92rem] text-neutral-600">
      {items.map((item) => (
        <li
          key={item}
          className="relative pl-4 before:absolute before:left-0 before:top-[0.65em] before:size-1.5 before:bg-primary before:content-['']"
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

export function LandingLogo({ className = '' }: { className?: string }) {
  return (
    <a
      href="#topo"
      aria-label="Gestor Beauty, início"
      className={`inline-flex min-h-11 items-center rounded-sm ${FOCUS} ${className}`}
    >
      <img src={logoUrl} alt="Gestor Beauty" className="block h-[30px] w-auto" />
    </a>
  );
}
