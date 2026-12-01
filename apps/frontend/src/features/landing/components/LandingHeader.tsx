import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BTN_PRIMARY, FOCUS, LandingLogo, WRAP } from './ui';

const NAV = [
  { href: '#para-quem', label: 'Para quem é' },
  { href: '#solucoes', label: 'Soluções' },
  { href: '#noivas', label: 'Noivas' },
  { href: '#diferenciais', label: 'Diferenciais' },
  { href: '#depoimentos', label: 'Depoimentos' },
  { href: '#perguntas', label: 'Perguntas' },
];

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <div className="bg-primary-900 text-[0.88rem] text-primary-100">
        <div
          className={`${WRAP} flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1 py-[9px] text-center`}
        >
          <span>
            <strong className="font-semibold">Novo:</strong> desconto no agendamento, com quem
            concedeu, motivo e histórico na comanda.
          </span>
          <a
            href="#noivas"
            className={`inline-flex min-h-11 items-center rounded-sm font-semibold text-primary-300 underline ${FOCUS}`}
          >
            Ver como funciona
          </a>
        </div>
      </div>
      <header className="sticky top-0 z-50 border-b border-neutral-200 bg-white">
        <div className={`${WRAP} flex min-h-[68px] items-center gap-6`}>
          <LandingLogo />
          <nav aria-label="Principal" className="ml-3 hidden gap-1 lg:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={`inline-flex min-h-11 items-center rounded-md px-3 text-[0.93rem] font-medium text-neutral-600 no-underline hover:bg-neutral-100 hover:text-neutral-800 ${FOCUS}`}
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              to="/login"
              className={`hidden min-h-11 items-center rounded-md px-3 text-[0.93rem] font-medium text-neutral-600 no-underline hover:text-neutral-800 lg:inline-flex ${FOCUS}`}
            >
              Já sou cliente
            </Link>
            <a href="#comecar" className={`${BTN_PRIMARY} hidden sm:inline-flex`}>
              Teste grátis
            </a>
            <button
              type="button"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? 'Fechar menu' : 'Abrir menu'}
              onClick={() => setOpen((v) => !v)}
              className={`inline-flex size-11 items-center justify-center rounded-md border border-neutral-300 text-neutral-800 lg:hidden ${FOCUS}`}
            >
              {open ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>
        <div
          id="mobile-nav"
          hidden={!open}
          className="border-t border-neutral-200 bg-white lg:hidden"
        >
          <nav aria-label="Principal (celular)" className={`${WRAP} grid pb-4 pt-2`}>
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={close}
                className={`min-h-11 border-b border-neutral-200 py-3 font-medium text-neutral-800 no-underline ${FOCUS}`}
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/login"
              onClick={close}
              className={`min-h-11 border-b border-neutral-200 py-3 font-medium text-neutral-800 no-underline ${FOCUS}`}
            >
              Já sou cliente
            </Link>
            <a href="#comecar" onClick={close} className={`${BTN_PRIMARY} mt-3`}>
              Teste grátis
            </a>
          </nav>
        </div>
      </header>
    </>
  );
}
