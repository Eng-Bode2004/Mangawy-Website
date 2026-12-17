import path from 'node:path';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['index.html', 'src/**/*.{ts,tsx}'].map((p) => path.join(import.meta.dirname, p).replace(/\\/g, '/')),
  theme: {
    extend: {
      colors: {
        void: '#05060A',
        deep: '#0A0D18',
        nebula: '#141A2E',
        panel: '#10131F',
        edge: '#242A40',
        orange: { DEFAULT: '#FF7A1A', 300: '#FFA45E', 600: '#E2541B' },
        plasma: '#FFB347',
        cyan: { DEFAULT: '#00E5FF', 200: '#8AF4FF', 600: '#00A9C2' },
        magenta: '#FF2E88',
        mint: '#3DFF9A',
        ink: { DEFAULT: '#F4F6FF', muted: '#8A93B2', dim: '#4D5573' },
      },
      fontFamily: {
        display: ['Orbitron', 'Cairo', 'sans-serif'],
        hud: ['"Share Tech Mono"', 'Cairo', 'monospace'],
        body: ['Cairo', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        neon: '0 0 0 1px rgba(255,122,26,.55), 0 0 24px rgba(255,122,26,.35)',
        'neon-cyan': '0 0 0 1px rgba(0,229,255,.5), 0 0 24px rgba(0,229,255,.3)',
        panel: '0 24px 60px -20px rgba(0,0,0,.7)',
      },
      keyframes: {
        flicker: { '0%,19%,21%,23%,25%,54%,56%,100%': { opacity: '1' }, '20%,24%,55%': { opacity: '.35' } },
        scan: { from: { transform: 'translateY(-100%)' }, to: { transform: 'translateY(100%)' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
        blink: { '0%,49%': { opacity: '1' }, '50%,100%': { opacity: '0' } },
        rise: { from: { opacity: '0', transform: 'translateY(16px)' }, to: { opacity: '1', transform: 'none' } },
        glitch: {
          '0%,100%': { clipPath: 'inset(0 0 0 0)', transform: 'none' },
          '20%': { clipPath: 'inset(20% 0 60% 0)', transform: 'translate(-3px,0)' },
          '40%': { clipPath: 'inset(60% 0 10% 0)', transform: 'translate(3px,0)' },
          '60%': { clipPath: 'inset(40% 0 40% 0)', transform: 'translate(-2px,0)' },
        },
        'scroll-hint': { '0%': { transform: 'translateY(-4px)', opacity: '0' }, '40%': { opacity: '1' }, '100%': { transform: 'translateY(12px)', opacity: '0' } },
      },
      animation: {
        flicker: 'flicker 3s linear infinite',
        scan: 'scan 6s linear infinite',
        float: 'float 6s ease-in-out infinite',
        blink: 'blink 1s steps(1) infinite',
        rise: 'rise .5s cubic-bezier(.2,.8,.2,1) both',
        glitch: 'glitch 2.4s steps(1) infinite',
        'scroll-hint': 'scroll-hint 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
