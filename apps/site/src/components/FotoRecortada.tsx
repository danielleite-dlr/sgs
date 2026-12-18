/**
 * Foto recortada no formato do símbolo da marca, com um bloco sólido da mesma forma
 * deslocado atrás. O `clipPath` fica no SVG invisível de `ClipDaMarca`.
 */

type Canto = 'top-right' | 'bottom-left' | 'bottom-right';

const RECUO: Record<Canto, { padding: string; bloco: string }> = {
  'top-right': { padding: '14px 14px 0 0', bloco: 'top-0 right-0' },
  'bottom-left': { padding: '0 0 14px 14px', bloco: 'bottom-0 left-0' },
  'bottom-right': { padding: '0 14px 14px 0', bloco: 'bottom-0 right-0' },
};

const CLIP = { clipPath: 'url(#gb-sil)' };

export function FotoRecortada({
  src,
  alt,
  canto,
  cor,
  posicao = 'center',
  largura = 260,
}: {
  src: string;
  alt: string;
  canto: Canto;
  cor: string;
  posicao?: string;
  largura?: number;
}) {
  const { padding, bloco } = RECUO[canto];
  return (
    <div
      className="relative box-border w-full"
      style={{ padding, maxWidth: largura }}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute ${bloco} h-[calc(100%-14px)] w-[calc(100%-14px)]`}
        style={{ ...CLIP, background: cor }}
      />
      <div className="relative">
        <div
          className="aspect-[80/84] w-full overflow-hidden bg-gb-mock-bar"
          style={{ ...CLIP, maxWidth: largura }}
        >
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="block size-full object-cover"
            style={{ objectPosition: posicao }}
          />
        </div>
      </div>
    </div>
  );
}

/** Definição do recorte. Fica uma vez só, no começo da página. */
export function ClipDaMarca() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <clipPath id="gb-sil" clipPathUnits="objectBoundingBox">
          <path d="M0.15 0 H0.85 A0.15 0.143 0 0 1 1 0.143 V0.857 A0.15 0.143 0 0 1 0.85 1 H0.5375 L0 0.571 V0.143 A0.15 0.143 0 0 1 0.15 0 Z" />
        </clipPath>
      </defs>
    </svg>
  );
}
