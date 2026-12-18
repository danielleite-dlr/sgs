import { BTN_INK, FOCUS, Marca, WRAP } from './ui';

const NAV = [
  { href: '#funcionalidades', label: 'Funcionalidades' },
  { href: '#segmentos', label: 'Para quem é' },
  { href: '#planos', label: 'Planos' },
  { href: '#duvidas', label: 'Dúvidas' },
];

export function SiteHeader() {
  return (
    <header className="border-b border-gb-line">
      <div
        className={`${WRAP} flex min-h-[76px] flex-wrap items-center justify-between gap-4 py-3`}
      >
        <Marca />
        <nav aria-label="Principal" className="flex flex-wrap gap-8">
          {NAV.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`inline-flex min-h-11 items-center text-[15px] font-medium text-gb-body no-underline hover:text-gb-ink ${FOCUS} rounded-sm`}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#entrar"
            className={`inline-flex min-h-11 items-center px-3.5 font-medium text-gb-ink no-underline ${FOCUS} rounded-sm`}
          >
            Entrar
          </a>
          <a href="#teste" className={BTN_INK}>
            Testar grátis
          </a>
        </div>
      </div>
    </header>
  );
}
