/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy:    { DEFAULT: '#0D1B4B', light: '#1A3A8F', dark: '#0A1540' },
        crimson: { DEFAULT: '#E63946', light: '#FF6B75', dark: '#C0303B' },
        azure:   { DEFAULT: '#1A73E8', light: '#4A9EFF', dark: '#1558B0' },
        slate:   { DEFAULT: '#F8F9FF', dark: '#1A1A2E' },
        rescue:  '#10B981',
        amber:   '#F59E0B',
      },
      fontFamily: { sans: ['Inter', 'Segoe UI', 'sans-serif'] },
      animation: {
        ticker:  'ticker 30s linear infinite',
        pulse2:  'pulse 2s cubic-bezier(0.4,0,0.6,1) infinite',
        fadeIn:  'fadeIn 0.4s ease-out',
        slideUp: 'slideUp 0.5s ease-out',
        counter: 'counter 2s ease-out forwards',
      },
      keyframes: {
        ticker:  { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(-100%)' } },
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(20px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
      },
    },
  },
  plugins: [],
}
