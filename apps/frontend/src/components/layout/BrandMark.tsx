import simboloClaroUrl from '@/assets/marca/simbolo-principal.svg';
import simboloBrancoUrl from '@/assets/marca/simbolo-branco.svg';
import type { BrandTone } from '@/lib/brand';

/**
 * Símbolo da marca Gestor Beauty (menu recolhido, topo do celular e gaveta).
 * `tone` diz em que fundo ele vai: 'claro' usa o roxo #7E22CE, 'escuro' usa o branco,
 * como manda o LEIA-ME da marca (261218-mrc).
 */
export function BrandMark({ tone = 'claro' }: { tone?: BrandTone }) {
  return (
    <img
      src={tone === 'escuro' ? simboloBrancoUrl : simboloClaroUrl}
      alt=""
      aria-hidden="true"
      data-testid="brand-symbol"
      data-tone={tone}
      className="h-8 w-8 shrink-0"
    />
  );
}
