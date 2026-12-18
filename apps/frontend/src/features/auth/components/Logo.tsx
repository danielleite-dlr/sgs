import logoClaroUrl from '@/assets/marca/logo-horizontal-principal.svg';
import logoEscuroUrl from '@/assets/marca/logo-horizontal-fundo-escuro.svg';
import type { BrandTone } from '@/lib/brand';

export function Logo({ tone = 'claro' }: { tone?: BrandTone }) {
  return (
    <div className="mb-lg flex justify-center">
      <img
        src={tone === 'escuro' ? logoEscuroUrl : logoClaroUrl}
        alt="Gestor Beauty"
        data-tone={tone}
        className="h-10 w-auto"
      />
    </div>
  );
}
