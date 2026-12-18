/**
 * Paleta da marca Gestor Beauty, compartilhada pelo sistema (`apps/frontend`) e pelo
 * site institucional (`apps/site`). Uma cor muda aqui e vale nos dois.
 *
 * Só cores. Raio, sombra e tipografia continuam em cada app: o sistema achata sombra e
 * raio pelo design system (D-26), o site precisa das sombras e dos cantos do material
 * aprovado da página de vendas.
 *
 * Sem `import type { Config } from 'tailwindcss'` de propósito: o preset é compilado
 * dentro de cada app (e copiado para dentro da imagem no build), e exigir os tipos do
 * tailwind onde ele mora quebraria o `tsc -b`.
 */
const preset = {
  theme: {
    extend: {
      colors: {

        border: 'hsl(var(--border))',
        input: 'hsl(var(--border))',
        ring: 'hsl(var(--ring))',
        background: 'var(--color-background)',
        foreground: 'var(--color-text)',
        primary: {
          50:  '#FAF5FF',
          100: '#F3E8FF',
          200: '#E9D5FF',
          300: '#D8B4FE',
          500: '#7E22CE',
          600: '#6B21A8',
          700: '#6B21A8',
          // Selecionado: filtro segmentado e subitem de menu ativo (D-26).
          800: '#581C87',
          900: '#250B42',
          DEFAULT: '#7E22CE',
          foreground: '#FFFFFF',
        },
        // Cores semânticas da Previsão de caixa (D-26): entrada/positivo, erro e alerta.
        success: {
          50:  '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          300: '#6EE7B7',
          500: '#109868',
          600: '#109868',
          700: '#0B7A53',
          DEFAULT: '#109868',
        },
        error: {
          50:  '#FEF2F2',
          100: '#FEE2E2',
          200: '#FECACA',
          300: '#FCA5A5',
          500: '#C53030',
          600: '#C53030',
          700: '#B91C1C',
          DEFAULT: '#C53030',
        },
        // Saída e valor negativo (D-26); erro de formulário continua em error-*.
        outflow: {
          50:  '#FDF0EB',
          500: '#D85A30',
          // Texto pequeno de saída/negativo: 5,37:1 sobre branco (WCAG AA). O 500 fica
          // para números grandes e gráficos, como no Stitch.
          700: '#B5481F',
          DEFAULT: '#D85A30',
        },
        warning: {
          50:  '#FDF3E3',
          100: '#FBE7C6',
          200: '#F7D29A',
          300: '#F3BC67',
          500: '#EF9F27',
          600: '#B36F0F',
          700: '#8A5300',
          DEFAULT: '#EF9F27',
        },
        info: { 500: '#0E61A8', DEFAULT: '#0E61A8' },
        // Cores de status da agenda (D-11).
        status: {
          scheduled: '#7E22CE',
          confirmed: '#109868',
          progress: '#0E61A8',
          done: '#49454F',
          missed: '#C53030',
        },
        destructive: { DEFAULT: '#C53030', foreground: '#FFFFFF' },
        // Todos os tons usados no código ficam declarados: o extend se mistura com a
        // paleta neutral padrão e um tom ausente voltaria ao cinza antigo (D-26).
        neutral: {
          0:   '#FFFFFF',
          50:  '#F9FAFB',
          100: '#F3F4F6',
          200: '#E5E7EB',
          300: '#D1D5DB',
          400: '#9CA3AF',
          500: '#6B7280',
          600: '#4B5563',
          700: '#374151',
          800: '#1F2937',
          900: '#111827',
        },
        muted: { DEFAULT: '#F3F4F6', foreground: '#6B7280' },
        accent: { DEFAULT: '#FAF5FF', foreground: '#250B42' },
        card: { DEFAULT: '#FFFFFF', foreground: '#1F2937' },
        popover: { DEFAULT: '#FFFFFF', foreground: '#1F2937' },
        secondary: { DEFAULT: '#F9FAFB', foreground: '#1F2937' },
      },
    },
  },
};

export default preset;
