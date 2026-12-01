import { Link } from 'react-router-dom';
import { FOCUS, LandingLogo, WRAP } from './ui';

const LINK = `rounded-sm py-1.5 text-neutral-600 no-underline hover:text-primary ${FOCUS}`;

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: 'Para quem é',
    links: [
      { href: '#para-quem', label: 'Salões de beleza' },
      { href: '#noivas', label: 'Studios de noivas' },
      { href: '#para-quem', label: 'Barbearias' },
      { href: '#para-quem', label: 'Clínicas de estética' },
    ],
  },
  {
    title: 'Produto',
    links: [
      { href: '#solucoes', label: 'Soluções' },
      { href: '#diferenciais', label: 'Diferenciais' },
      { href: '#perguntas', label: 'Perguntas frequentes' },
      { href: '#comecar', label: 'Teste grátis' },
    ],
  },
];

export function LandingFooter() {
  return (
    <footer className="border-t border-neutral-200 bg-white text-[0.92rem]">
      <div className={`${WRAP} grid gap-10 pb-8 pt-14`}>
        <div className="grid grid-cols-2 gap-8 min-[861px]:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))]">
          <div className="col-span-full grid content-start gap-3 min-[861px]:col-span-1">
            <LandingLogo className="justify-self-start" />
            <p className="max-w-[36ch] text-neutral-500">
              Sistema de gestão para salões, barbearias, clínicas de estética e studios de noivas.
            </p>
          </div>
          {COLUMNS.map((col) => (
            <div key={col.title} className="grid content-start gap-1">
              <h4 className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-neutral-500">
                {col.title}
              </h4>
              {col.links.map((l) => (
                <a key={l.label} href={l.href} className={LINK}>
                  {l.label}
                </a>
              ))}
            </div>
          ))}
          <div className="grid content-start gap-1">
            <h4 className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-neutral-500">
              Empresa
            </h4>
            <a href="#comecar" className={LINK}>
              Contato
            </a>
            <Link to="/login" className={LINK}>
              Já sou cliente
            </Link>
            <a href="#topo" className={LINK}>
              Termos de uso
            </a>
            <a href="#topo" className={LINK}>
              Política de privacidade
            </a>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-neutral-200 pt-5 text-[0.85rem] text-neutral-500">
          <span>© 2026 Gestor Beauty. Todos os direitos reservados.</span>
          <span>Feito no Brasil</span>
        </div>
      </div>
    </footer>
  );
}
