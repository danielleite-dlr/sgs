import { ClipDaMarca } from '@/components/FotoRecortada';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { FOCUS } from '@/components/ui';
import { CtaTeste } from '@/sections/CtaTeste';
import { Depoimentos } from '@/sections/Depoimentos';
import { Dores } from '@/sections/Dores';
import { Duvidas } from '@/sections/Duvidas';
import { Funcionalidades } from '@/sections/Funcionalidades';
import { Hero } from '@/sections/Hero';
import { Historia } from '@/sections/Historia';
import { Passos } from '@/sections/Passos';
import { Planos } from '@/sections/Planos';
import { Segmentos } from '@/sections/Segmentos';

export default function HomePage() {
  return (
    <div className="w-full bg-white font-sans text-gb-ink antialiased">
      <ClipDaMarca />
      <a
        href="#topo"
        className={`sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 ${FOCUS}`}
      >
        Pular para o conteúdo
      </a>
      <SiteHeader />
      <main id="topo">
        <Hero />
        <Dores />
        <Segmentos />
        <Funcionalidades />
        <Passos />
        <Historia />
        <Planos />
        <Depoimentos />
        <Duvidas />
        <CtaTeste />
      </main>
      <SiteFooter />
    </div>
  );
}
