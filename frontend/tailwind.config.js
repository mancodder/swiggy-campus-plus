/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        swiggy: {
          50: '#FFF4EB',
          100: '#FFE6D1',
          200: '#FFC89A',
          300: '#FFA45B',
          400: '#FD9033',
          500: '#FC8019',
          600: '#E56C0A',
          700: '#BF5506',
        },
        canvas: '#FAF8F5',
        surface: '#FFFFFF',
        charcoal: '#282C3F',
        ink: '#1C1917',
        muted: '#686B78',
        borderSoft: '#ECEAE4',
        savings: {
          50: '#ECFDF5',
          100: '#D1FAE5',
          500: '#1BA672',
          600: '#158B5E',
          700: '#0F6F4A',
        },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(28, 25, 23, 0.04), 0 6px 20px rgba(28, 25, 23, 0.04)',
        cardHover: '0 4px 12px rgba(28, 25, 23, 0.06), 0 14px 32px rgba(28, 25, 23, 0.08)',
        orangeGlow: '0 6px 20px rgba(252, 128, 25, 0.25)',
      },
    },
  },
  plugins: [],
}
