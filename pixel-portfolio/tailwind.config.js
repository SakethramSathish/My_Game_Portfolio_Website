/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        void: '#0A0908',
        coal: '#100E0A',
        panel: '#171410',
        panel2: '#1E1A14',
        line: '#2E281F',
        smoke: '#8E8375',
        ash: '#A9A08F',
        bone: '#EAE2D4',
        cream: '#F7F1E4',
        ember: '#FF7A1A',
        burnt: '#C24A12',
        amber: '#FFB627',
        gold: '#F2D024',
        crimson: '#E0362B',
        // crimson is for fills; tiny alarm *text* needs the lighter step to clear 4.5:1
        flare: '#EE5546',
        deep: '#7A1B12',
        phos: '#7ACB4E',
        olive: '#42502A',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'Verdana', 'sans-serif'],
        pixel: ['"Press Start 2P"', '"Space Grotesk"', 'monospace'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'Menlo', 'monospace'],
      },
      letterSpacing: {
        mega: '0.35em',
      },
      transitionTimingFunction: {
        pixel: 'cubic-bezier(0.2, 0.9, 0.1, 1)',
      },
      keyframes: {
        blink: { '0%,49%': { opacity: 1 }, '50%,100%': { opacity: 0 } },
        flicker: {
          '0%,100%': { opacity: 0.85 },
          '45%': { opacity: 1 },
          '47%': { opacity: 0.55 },
          '49%': { opacity: 1 },
        },
        drift: {
          '0%': { transform: 'translate3d(0,0,0)' },
          '100%': { transform: 'translate3d(0,-40px,0)' },
        },
        sheen: {
          '0%': { transform: 'translateX(-120%)' },
          '100%': { transform: 'translateX(220%)' },
        },
        pulseRing: {
          '0%': { transform: 'scale(0.9)', opacity: 0.9 },
          '100%': { transform: 'scale(1.6)', opacity: 0 },
        },
        marquee: {
          '0%': { transform: 'translate3d(0,0,0)' },
          '100%': { transform: 'translate3d(-50%,0,0)' },
        },
      },
      animation: {
        blink: 'blink 1s steps(1) infinite',
        flicker: 'flicker 6s ease-in-out infinite',
        sheen: 'sheen 2.4s cubic-bezier(0.3,0,0.2,1) infinite',
        pulseRing: 'pulseRing 1.6s ease-out infinite',
        marquee: 'marquee 32s linear infinite',
      },
      boxShadow: {
        crt: '0 0 0 1px #2E281F, 0 30px 80px -40px rgba(255,122,26,0.35)',
        ember: '0 0 0 1px rgba(255,122,26,0.35), 0 18px 60px -28px rgba(255,122,26,0.55)',
      },
    },
  },
  plugins: [],
};
