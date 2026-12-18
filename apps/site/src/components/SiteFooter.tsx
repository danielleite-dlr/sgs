import { FOCUS, Marca, WRAP } from './ui';

const COLUNAS: { titulo: string; links: { label: string; href: string }[] }[] = [
  {
    titulo: 'Funcionalidades',
    links: [
      { label: 'Agenda', href: '#funcionalidades' },
      { label: 'Noivas e eventos', href: '#funcionalidades' },
      { label: 'Contratos', href: '#funcionalidades' },
      { label: 'Comercial e WhatsApp', href: '#funcionalidades' },
      { label: 'Anamnese', href: '#funcionalidades' },
      { label: 'Financeiro', href: '#funcionalidades' },
    ],
  },
  {
    titulo: 'Para quem é',
    links: [
      { label: 'Salão de beleza', href: '#segmentos' },
      { label: 'Clínica de estética', href: '#segmentos' },
      { label: 'Esmalteria', href: '#segmentos' },
      { label: 'Studio de noivas', href: '#segmentos' },
      { label: 'Barbearia', href: '#segmentos' },
    ],
  },
  {
    titulo: 'Recursos',
    links: [
      { label: 'Fale com a gente', href: '#comecar' },
      { label: 'Perguntas frequentes', href: '#duvidas' },
      { label: 'Central de ajuda', href: '#ajuda' },
      { label: 'Blog', href: '#blog' },
      { label: 'Novidades do sistema', href: '#novidades' },
    ],
  },
  {
    titulo: 'Empresa',
    links: [
      { label: 'Sobre o Gestor Beauty', href: '#sobre' },
      { label: 'Fale com a gente', href: '#contato' },
      { label: 'Seja parceiro', href: '#parceiros' },
      { label: 'Termos de uso', href: '#termos' },
      { label: 'Política de privacidade', href: '#privacidade' },
    ],
  },
];

const REDES = [
  {
    nome: 'Instagram',
    href: '#instagram',
    path: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
      </>
    ),
  },
  {
    nome: 'WhatsApp',
    href: '#whatsapp',
    path: (
      <>
        <path d="M3 21l1.6-4.6A8.5 8.5 0 1 1 8 19.6z" />
        <path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1-1.2 2 1-.4 1.6c-3.6.4-7.7-3.7-7.3-7.3L10.4 7l1 2z" />
      </>
    ),
  },
  {
    nome: 'YouTube',
    href: '#youtube',
    path: (
      <>
        <rect x="2" y="5" width="20" height="14" rx="4" />
        <path d="M10 9l5 3-5 3z" />
      </>
    ),
  },
];

const LINK = `inline-flex min-h-11 items-center text-[15px] text-gb-on-dark-bright no-underline hover:text-white ${FOCUS} rounded-sm`;

export function SiteFooter() {
  return (
    <footer id="contato" className="bg-gb-ink text-white">
      <div className={`${WRAP} flex flex-col gap-14 pb-14 pt-[72px]`}>
        <div className="flex flex-wrap gap-12">
          <div className="flex min-w-0 flex-[1.4_1_260px] flex-col gap-[18px]">
            <Marca size={36} textSize="text-[22px]" tone="escuro" />
            <p className="m-0 max-w-[300px] text-[15px] leading-relaxed text-gb-on-dark-soft">
              Sistema de gestão para salões de beleza, clínicas de estética, esmalterias e studios
              de noivas.
            </p>
            <div className="flex flex-col gap-1.5 text-[15px] text-gb-on-dark-bright">
              <span>[WhatsApp de atendimento]</span>
              <span>[e-mail de contato]</span>
              <span className="text-sm text-gb-on-dark-faint">
                Atendimento de segunda a sexta, [horário]
              </span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {REDES.map((r) => (
                <a
                  key={r.nome}
                  href={r.href}
                  aria-label={r.nome}
                  className={`inline-flex size-11 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 ${FOCUS}`}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {r.path}
                  </svg>
                </a>
              ))}
            </div>
          </div>

          {COLUNAS.map((col) => (
            <div key={col.titulo} className="flex min-w-0 flex-[1_1_170px] flex-col gap-1">
              <h2 className="m-0 mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-gb-on-dark-faint">
                {col.titulo}
              </h2>
              {col.links.map((l) => (
                <a key={l.label} href={l.href} className={LINK}>
                  {l.label}
                </a>
              ))}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap justify-between gap-3 border-t border-gb-dark-line pt-6 text-sm text-gb-on-dark-faint">
          <span>© 2026 Gestor Beauty · [Razão social] · CNPJ [00.000.000/0000-00] · Osasco, SP</span>
          <span className="flex flex-wrap gap-4">
            <a href="#termos" className={`${LINK} text-sm`}>Termos de uso</a>
            <a href="#privacidade" className={`${LINK} text-sm`}>Privacidade</a>
            <a href="#lgpd" className={`${LINK} text-sm`}>LGPD</a>
            <a href="#cookies" className={`${LINK} text-sm`}>Cookies</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
