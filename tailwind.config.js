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
        twilight: {
          bg: '#191422',
          bgMid: '#241d31',
          surface: 'rgba(255, 255, 255, 0.07)',
          surfaceHover: 'rgba(255, 255, 255, 0.11)',
          border: 'rgba(255, 255, 255, 0.14)',
          cream: '#ebe9d8',
          creamSoft: '#f5f2e8',
          sage: '#d6e2c6',
          ink: '#f7f5fb',
          muted: 'rgba(247, 245, 251, 0.6)',
        },
        katana: {
          bg: '#191422',
          surface: '#241d31',
          surfaceLight: '#2e253e',
          glass: 'rgba(255, 255, 255, 0.07)',
          border: 'rgba(255, 255, 255, 0.14)',
          glowCyan: '#d6e2c6',
          glowCoral: '#e5b8c6',
          glowMint: '#d6e2c6',
          glowAmber: '#ebe9d8',
          glowIndigo: '#b8a9d9',
          sakura: '#f4c2d7',
        }
      },
      fontFamily: {
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 24px -4px rgba(214, 226, 198, 0.35)',
        'glow-coral': '0 0 24px -4px rgba(229, 184, 198, 0.32)',
        'glow-mint': '0 0 24px -4px rgba(214, 226, 198, 0.35)',
        'glow-amber': '0 0 24px -4px rgba(235, 233, 216, 0.35)',
        'glow-purple': '0 0 24px -4px rgba(184, 169, 217, 0.35)',
        'glow-cream': '0 0 24px rgba(235, 233, 216, 0.32)',
        'glass': '0 16px 44px -10px rgba(8, 5, 18, 0.45)',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 4s ease-in-out infinite',
        'petal': 'petalFall 10s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        petalFall: {
          '0%': { transform: 'translate(0, -10px) rotate(0deg)', opacity: '0' },
          '20%': { opacity: '0.8' },
          '80%': { opacity: '0.8' },
          '100%': { transform: 'translate(100px, 100vh) rotate(360deg)', opacity: '0' }
        }
      }
    },
  },
  plugins: [],
}
