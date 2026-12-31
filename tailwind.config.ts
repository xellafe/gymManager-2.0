import type { Config } from 'tailwindcss'
import forms from '@tailwindcss/forms'

const config: Config = {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    /* Angoli squadrati: 4 px ovunque, 2 px nei dettagli interni. Sostituisce la scala di Tailwind. */
    borderRadius: {
      none: '0',
      sm: '2px',
      DEFAULT: '2px',
      md: '4px',
      lg: '4px',
      xl: '4px',
      '2xl': '4px',
      full: '9999px'
    },
    extend: {
      colors: {
        primary: {
          50: 'rgb(var(--color-primary-50) / <alpha-value>)',
          100: 'rgb(var(--color-primary-100) / <alpha-value>)',
          200: 'rgb(var(--color-primary-200) / <alpha-value>)',
          300: 'rgb(var(--color-primary-300) / <alpha-value>)',
          400: 'rgb(var(--color-primary-400) / <alpha-value>)',
          500: 'rgb(var(--color-primary-500) / <alpha-value>)',
          600: 'rgb(var(--color-primary-600) / <alpha-value>)',
          700: 'rgb(var(--color-primary-700) / <alpha-value>)',
          800: 'rgb(var(--color-primary-800) / <alpha-value>)',
          900: 'rgb(var(--color-primary-900) / <alpha-value>)'
        },
        canvas: 'rgb(var(--color-canvas) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          raised: 'rgb(var(--color-surface-raised) / <alpha-value>)',
          overlay: 'rgb(var(--color-surface-overlay) / <alpha-value>)'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif']
      },
      /*
       * Scala tipografica (interlinea sempre multipla di 4 px):
       * xs 12/16 etichette · sm 14/20 testo · base 16/24 titoli di sezione ·
       * lg 20/28 titoli di finestra · 2xl 24/32 titolo pagina · 3xl 32/40 numeri chiave.
       * Si ridefiniscono solo i passi che in Tailwind escono dalla scala (lg, 3xl).
       */
      fontSize: {
        lg: ['1.25rem', { lineHeight: '1.75rem' }],
        '3xl': ['2rem', { lineHeight: '2.5rem' }]
      },
      /* Ombra di finestre e menu; quelle delle schede stanno in globals.css. */
      boxShadow: {
        raised: '0 4px 8px rgb(17 24 39 / 0.06), 0 24px 48px -16px rgb(17 24 39 / 0.24)'
      }
    }
  },
  plugins: [forms]
}

export default config
