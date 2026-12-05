/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0fdf4',
          100: '#dcfce7',
          200: '#bbf7d0',
          300: '#86efac',
          400: '#4ade80',
          500: '#22c55e',
          600: '#16a34a',
          700: '#15803d',
          800: '#166534',
          900: '#0d5c3a',
          950: '#063821',
        },
        brand: {
          dark: '#0e3d29',
          green: '#105e38',
          lightGreen: '#eef8f2',
          accent: '#059669',
        },
        surface: {
          dark0: '#0b0c0e', // Pure deep graphite canvas void
          dark1: '#121316', // Graphite container / panel / sidebar
          dark2: '#17191e', // Graphite card / raised surface
          dark3: '#1f2128', // Graphite card hover / interactive
        },
        slate: {
          950: '#070709',
          900: '#121316',
          850: '#15161b',
          800: '#17191e',
          750: '#1b1d23',
          700: '#242730', // Crisp graphite border
          650: '#2e313c',
          600: '#3a3e4c',
          500: '#646979',
          400: '#9499a8',
        }
      },
      fontFamily: {
        sans: ['Roboto', '"Wix Madefor Display"', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        display: ['Comfortaa', 'sans-serif'],
        comfortaa: ['Comfortaa', 'sans-serif'],
        source: ['"Source Code Pro"', 'monospace'],
        mono: ['"Source Code Pro"', 'monospace'],
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.05), 0 4px 6px -2px rgba(0, 0, 0, 0.02)',
        'card': '0 8px 30px rgba(0, 0, 0, 0.04)',
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)',
        'dark-card': '0 4px 20px -2px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.06)',
        'dark-card-hover': '0 10px 30px -4px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(16, 185, 129, 0.25)',
        'dark-glow-emerald': '0 0 25px -4px rgba(16, 185, 129, 0.35), 0 0 0 1px rgba(52, 211, 153, 0.5)',
      }
    },
  },
  plugins: [],
}
