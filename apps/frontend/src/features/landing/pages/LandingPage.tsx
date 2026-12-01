import { MessageCircle } from 'lucide-react';
import { LandingBridal } from '../components/LandingBridal';
import { LandingDifferentials } from '../components/LandingDifferentials';
import { LandingFaq } from '../components/LandingFaq';
import { LandingFinalCta } from '../components/LandingFinalCta';
import { LandingFacts } from '../components/LandingFacts';
import { LandingFooter } from '../components/LandingFooter';
import { LandingHeader } from '../components/LandingHeader';
import { LandingHero } from '../components/LandingHero';
import { LandingSegments } from '../components/LandingSegments';
import { LandingSolutions } from '../components/LandingSolutions';
import { LandingSteps } from '../components/LandingSteps';
import { LandingTestimonials } from '../components/LandingTestimonials';
import { BTN_PRIMARY } from '../components/ui';

export default function LandingPage() {
  return (
    <div className="min-h-screen scroll-smooth bg-neutral-50 font-sans text-base leading-relaxed text-neutral-800 antialiased motion-reduce:scroll-auto [&_[id]]:scroll-mt-[88px]">
      <a
        href="#topo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-md focus:bg-white focus:px-4 focus:py-2"
      >
        Pular para o conteúdo
      </a>
      <LandingHeader />
      <main id="topo">
        <LandingHero />
        <LandingSegments />
        <LandingSolutions />
        <LandingBridal />
        <LandingFacts />
        <LandingTestimonials />
        <LandingDifferentials />
        <LandingSteps />
        <LandingFaq />
        <LandingFinalCta />
      </main>
      <LandingFooter />
      <a
        href="#comecar"
        aria-label="Fale com a gente"
        className={`${BTN_PRIMARY} fixed bottom-4 right-4 z-40 max-sm:size-[52px] max-sm:px-0 shadow-[0_2px_8px_rgb(0_0_0/0.18)]`}
      >
        <MessageCircle size={20} aria-hidden="true" />
        <span className="max-sm:hidden">Fale com a gente</span>
      </a>
    </div>
  );
}
