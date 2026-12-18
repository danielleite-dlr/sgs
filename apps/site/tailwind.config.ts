import type { Config } from 'tailwindcss';
import brand from '../../packages/shared/tailwind-preset';

/**
 * Site institucional. A paleta da marca vem do preset compartilhado com o sistema;
 * o que é só do site fica aqui: os neutros arroxeados da página de vendas, as fontes
 * (Sora/DM Sans, diferentes das do sistema), os cantos arredondados e a sombra do hero.
 *
 * `gb-*` são os tons do material aprovado que não existem no sistema. Os que existem
 * continuam vindo do preset: #250B42 é `primary-900`, #7E22CE é `primary`,
 * #D8B4FE é `primary-300`.
 */
const config: Config = {
  presets: [brand],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        gb: {
          ink: '#250B42',
          body: '#4A3D60',
          subtle: '#6B6280',
          line: '#EEE8F5',
          wash: '#FAF7FD',
          lilac: '#F5EEFE',
          vivid: '#A855F7',
          // Tons sobre o roxo escuro (CTA final e rodapé)
          'on-dark': '#D9CCEB',
          'on-dark-soft': '#C9B8E3',
          'on-dark-faint': '#A898C4',
          'on-dark-bright': '#E9DDFB',
          'dark-line': '#5B3A85',
          // Tons das telas de exemplo do sistema
          'mock-bg': '#FAFAFC',
          'mock-bar': '#EDE4FA',
          'mock-dot': '#E4DCEF',
        },
      },
      fontFamily: {
        sans: ['"DM Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Sora', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        none: '0px',
        sm: '6px',
        DEFAULT: '8px',
        md: '10px',
        lg: '12px',
        xl: '14px',
        '2xl': '18px',
        '3xl': '28px',
        full: '9999px',
      },
      boxShadow: {
        hero: '0 24px 60px rgba(37,11,66,0.10)',
        card: '0 2px 10px rgba(37,11,66,0.05)',
      },
    },
  },
  plugins: [],
};

export default config;
