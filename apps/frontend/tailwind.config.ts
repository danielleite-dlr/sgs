import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';
import brand from '../../packages/shared/tailwind-preset';

const config: Config = {
  // A paleta da marca vem do preset compartilhado com o site (packages/shared).
  presets: [brand],
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    container: { center: true, padding: '1rem' },
    extend: {
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        '2xl': '48px',
        '3xl': '64px',
      },
      // Sora é a fonte da marca (261218-mrc); a interface acompanha e a serifa saiu.
      fontFamily: {
        sans: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // Escala Gestor Beauty (06-UI-SPEC §2)
        label:   ['13px', { lineHeight: '18px', fontWeight: '600' }],
        body:    ['14px', { lineHeight: '20px', fontWeight: '400' }],
        heading: ['20px', { lineHeight: '28px', fontWeight: '600', letterSpacing: '-0.01em' }],
        display: ['28px', { lineHeight: '36px', fontWeight: '600', letterSpacing: '-0.01em' }],
        'display-lg': [
          '36px',
          { lineHeight: '44px', fontWeight: '600', letterSpacing: '-0.02em' },
        ],
        'headline-lg': [
          '26px',
          { lineHeight: '32px', fontWeight: '600', letterSpacing: '-0.015em' },
        ],
        'headline-md': [
          '20px',
          { lineHeight: '28px', fontWeight: '600', letterSpacing: '-0.01em' },
        ],
        'headline-sm': ['17px', { lineHeight: '24px', fontWeight: '600' }],
        overline: ['12px', { lineHeight: '16px', fontWeight: '600', letterSpacing: '0.04em' }],
        data:     ['13px', { lineHeight: '18px', fontWeight: '500', letterSpacing: '0.02em' }],
      },
      // Raio (D-26): cartões 8 px (lg), controles 6 px (md), selos 4 px (DEFAULT/sm);
      // rounded-full só em avatar e ponto de status.
      borderRadius: {
        none: '0px',
        sm: '4px',
        DEFAULT: '4px',
        md: '6px',
        lg: '8px',
        xl: '8px',
        '2xl': '8px',
        '3xl': '8px',
        full: '9999px',
      },
      // Sombra leve só em cartões, faixas e filtro segmentado (D-26); nenhuma sombra grande.
      // `0 0 #0000` e não `none`: o Tailwind monta uma lista de box-shadow junto com o ring,
      // e `none` dentro de lista é CSS inválido.
      boxShadow: {
        sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        DEFAULT: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        md: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        lg: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        xl: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        '2xl': '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        inner: '0 0 #0000',
        none: '0 0 #0000',
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
