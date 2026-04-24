/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Orbitron"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        bg: {
          DEFAULT: '#07060d',
          soft: '#0d0b1a',
          card: 'rgba(18, 14, 34, 0.7)',
        },
        neon: {
          cyan: '#00f0ff',
          magenta: '#ff2bd6',
          violet: '#7c3aed',
          green: '#39ff9e',
          yellow: '#ffe94a',
        },
      },
      boxShadow: {
        'neon-cyan': '0 0 12px rgba(0,240,255,0.55), 0 0 30px rgba(0,240,255,0.25)',
        'neon-magenta': '0 0 12px rgba(255,43,214,0.55), 0 0 30px rgba(255,43,214,0.25)',
        'neon-green': '0 0 12px rgba(57,255,158,0.55), 0 0 30px rgba(57,255,158,0.25)',
      },
      keyframes: {
        pulseGlow: {
          '0%,100%': { filter: 'drop-shadow(0 0 6px currentColor)' },
          '50%': { filter: 'drop-shadow(0 0 18px currentColor)' },
        },
        gridMove: {
          '0%': { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '40px 40px' },
        },
        flicker: {
          '0%,100%': { opacity: '1' },
          '45%': { opacity: '1' },
          '47%': { opacity: '0.6' },
          '49%': { opacity: '1' },
        },
      },
      animation: {
        pulseGlow: 'pulseGlow 2.4s ease-in-out infinite',
        gridMove: 'gridMove 12s linear infinite',
        flicker: 'flicker 6s infinite',
      },
    },
  },
  plugins: [],
}
