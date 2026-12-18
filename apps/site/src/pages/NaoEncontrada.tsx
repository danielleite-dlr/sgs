import { BTN_PRIMARY, H2, WRAP } from '@/components/ui';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';

export default function NaoEncontrada() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-gb-ink antialiased">
      <SiteHeader />
      <main className={`${WRAP} flex flex-1 flex-col items-center justify-center gap-5 py-32 text-center`}>
        <h1 className={H2}>Esta página não existe.</h1>
        <p className="m-0 text-lg text-gb-body">
          O endereço pode ter mudado de lugar. Volte para a página inicial.
        </p>
        <a href="/" className={BTN_PRIMARY}>
          Ir para o início
        </a>
      </main>
      <SiteFooter />
    </div>
  );
}
