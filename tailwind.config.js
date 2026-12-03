/** @type {import('tailwindcss').Config} */
// Tema "Rosa-chá": tons pastel quentes com texto em ameixa.
// As escalas slate/emerald/red/amber/sky/fuchsia/indigo foram redefinidas de propósito:
// assim todas as telas já escritas com essas classes ganham a paleta nova sem reescrever.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Figtree', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'ui-serif', 'serif'],
      },
      colors: {
        // cor principal (rosa-chá). 500 para preenchimentos, 600/700 para texto sobre branco.
        brand: {
          50: '#fff1f6',
          100: '#ffe3ee',
          200: '#fdc9dc',
          300: '#f8adc7',
          400: '#f294b6',
          500: '#e57aa0',
          600: '#b94a76',
          700: '#9a3a61',
        },
        // neutros com leve tom de ameixa
        slate: {
          50: '#fff8fa',
          100: '#fbeff3',
          200: '#f3e1e8',
          300: '#e6cbd8',
          400: '#b89bb0',
          500: '#7d6178',
          600: '#654a61',
          700: '#533a50',
          800: '#43283f',
          900: '#33202f',
        },
        // positivo: menta
        emerald: {
          50: '#effaf5',
          100: '#d9f3e7',
          200: '#b9e8d3',
          500: '#58b894',
          600: '#2a8666',
          700: '#1f6b50',
        },
        // negativo / alerta forte: coral
        red: {
          50: '#fff1f3',
          100: '#ffe1e6',
          200: '#ffc7d0',
          500: '#e5667c',
          600: '#c9455e',
          700: '#a63248',
        },
        // atenção: manteiga
        amber: {
          50: '#fffbea',
          100: '#fff1c2',
          200: '#fde597',
          700: '#7d5f0e',
          800: '#654c0a',
        },
        sky: {
          50: '#f1f8ff',
          100: '#dff0ff',
          500: '#78b4e8',
          700: '#2f6a9a',
        },
        fuchsia: {
          100: '#f8e1f6',
          500: '#d98fd3',
          700: '#8a3d86',
        },
        indigo: {
          50: '#f3f0fd',
          100: '#e7e1fa',
          700: '#5b49a8',
        },
        // acento lilás (usado nas áreas e nos ícones)
        lilac: {
          100: '#efe7ff',
          200: '#ddd0fa',
          500: '#a98be0',
          700: '#6a4fa8',
        },
        peach: {
          100: '#ffeadb',
          200: '#ffd5b8',
          500: '#f2a272',
          700: '#a8581f',
        },
      },
      boxShadow: {
        soft: '0 10px 30px -14px rgba(185, 74, 118, 0.28)',
        lift: '0 14px 34px -12px rgba(185, 74, 118, 0.38)',
      },
      borderRadius: {
        '4xl': '2rem',
      },
    },
  },
  plugins: [],
}
