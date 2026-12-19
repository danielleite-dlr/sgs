import { useState } from 'react';
import { BTN_PRIMARY, FOCUS, Marca, URL_LOGIN, WRAP } from './ui';

const NAV = [
  { href: '#funcionalidades', label: 'Funcionalidades' },
  { href: '#segmentos', label: 'Para quem é' },
  { href: '#comecar', label: 'Fale com a gente' },
  { href: '#duvidas', label: 'Dúvidas' },
];

const LINK_DESKTOP = `inline-flex min-h-11 items-center text-[15px] font-medium text-gb-body no-underline hover:text-gb-ink ${FOCUS} rounded-sm`;
const LINK_MOBILE = `flex min-h-11 items-center border-b border-gb-line py-3 font-medium text-gb-ink no-underline ${FOCUS}`;

/**
 * No celular o menu vira um botão: o material aprovado deixava os quatro links
 * quebrarem em três linhas, e o cabeçalho comia um terço da tela.
 */
export function SiteHeader() {
  const [aberto, setAberto] = useState(false);
  const fechar = () => setAberto(false);

  return (
    <header className="border-b border-gb-line bg-white">
      <div className={`${WRAP} flex min-h-[76px] items-center justify-between gap-4 py-3`}>
        <Marca />

        <nav aria-label="Principal" className="hidden gap-8 lg:flex">
          {NAV.map((item) => (
            <a key={item.href} href={item.href} className={LINK_DESKTOP}>
              {item.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={URL_LOGIN}
            className={`hidden min-h-11 items-center px-3.5 font-medium text-gb-ink no-underline sm:inline-flex ${FOCUS} rounded-sm`}
          >
            Entrar
          </a>
          <a href="#comecar" className={`${BTN_PRIMARY} hidden sm:inline-flex`}>
            Testar grátis
          </a>
          <button
            type="button"
            aria-expanded={aberto}
            aria-controls="menu-do-site"
            aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setAberto((v) => !v)}
            className={`inline-flex size-11 items-center justify-center rounded-md border border-gb-line text-gb-ink lg:hidden ${FOCUS}`}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {aberto ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
            </svg>
          </button>
        </div>
      </div>

      <div id="menu-do-site" hidden={!aberto} className="border-t border-gb-line bg-white lg:hidden">
        <nav aria-label="Principal (celular)" className={`${WRAP} grid pb-4 pt-2`}>
          {NAV.map((item) => (
            <a key={item.href} href={item.href} onClick={fechar} className={LINK_MOBILE}>
              {item.label}
            </a>
          ))}
          <a href={URL_LOGIN} onClick={fechar} className={LINK_MOBILE}>
            Entrar
          </a>
          <a href="#comecar" onClick={fechar} className={`${BTN_PRIMARY} mt-3 sm:hidden`}>
            Testar grátis
          </a>
        </nav>
      </div>
    </header>
  );
}
