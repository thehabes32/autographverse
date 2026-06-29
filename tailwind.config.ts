import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Autographverse brand palette
        bg: {
          primary: '#07070f',
          secondary: '#0f0f1a',
          card: '#13131f',
          hover: '#1a1a2a',
        },
        gold: {
          DEFAULT: '#a855f7',
          light: '#c084fc',
          dark: '#9333ea',
          muted: '#581c87',
        },
        tile: {
          correct: '#22c55e',
          wrong: '#2a2a3a',
          border: '#1e1e2e',
        },
        accent: {
          blue: '#3b82f6',
          purple: '#8b5cf6',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-bebas)', 'Impact', 'sans-serif'],
      },
      animation: {
        'flip-in': 'flipIn 0.4s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'shine': 'shine 2s linear infinite',
        'card-reveal': 'cardReveal 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'pulse-gold': 'pulseGold 1.5s ease-in-out infinite',
      },
      keyframes: {
        flipIn: {
          '0%': { transform: 'rotateX(-90deg)', opacity: '0' },
          '100%': { transform: 'rotateX(0deg)', opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        shine: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        cardReveal: {
          '0%': { transform: 'scale(0.8) rotateY(180deg)', opacity: '0' },
          '100%': { transform: 'scale(1) rotateY(0deg)', opacity: '1' },
        },
        pulseGold: {
          '0%, 100%': { boxShadow: '0 0 10px rgba(168, 85, 247, 0.3)' },
          '50%': { boxShadow: '0 0 25px rgba(168, 85, 247, 0.7)' },
        },
      },
      backgroundImage: {
        'gold-foil': 'linear-gradient(135deg, #a855f7 0%, #9333ea 25%, #c084fc 50%, #9333ea 75%, #a855f7 100%)',
        'card-gradient': 'linear-gradient(135deg, #13131f 0%, #1a1a2e 100%)',
      },
    },
  },
  plugins: [],
}

export default config
