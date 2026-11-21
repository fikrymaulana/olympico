import type { Config } from 'tailwindcss';

// "Cut-Paper Workbook" tokens. Source of truth and reasons: DESIGN.md section 3.
// Contrast for every text pairing was checked against WCAG AA (see DESIGN.md).
const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: '#FFF7E8', // page background
        ink: {
          DEFAULT: '#1E2A47', // text, outlines, hard shadows
          soft: '#5A6478', // secondary text (5.59:1 on paper)
        },
        maths: { DEFAULT: '#1767B8', tint: '#E4EFFA' },
        science: { DEFAULT: '#7A3E9D', tint: '#F1E7F7' },
        sun: '#FFC93C', // highlight only; ink text on it
        tangerine: '#F07B1D', // one primary action per screen; never a text colour
        correct: { DEFAULT: '#1E7A34', tint: '#E3F4E6' },
        wrong: { DEFAULT: '#B3261E', tint: '#FBE6E4' },
      },
      fontFamily: {
        sans: ['var(--font-lexend)', 'system-ui', 'sans-serif'],
        display: ['var(--font-fredoka)', 'var(--font-lexend)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '14px',
        btn: '12px',
        field: '10px',
      },
      boxShadow: {
        // Hard offset shadow: marks a piece that can be pressed.
        piece: '4px 4px 0 0 #1E2A47',
        'piece-lift': '6px 6px 0 0 #1E2A47',
      },
      keyframes: {
        pop: {
          '0%, 100%': { transform: 'scale(1)' },
          '50%': { transform: 'scale(1.04)' },
        },
        shake: {
          '0%, 100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-4px)' },
          '75%': { transform: 'translateX(4px)' },
        },
      },
      animation: {
        pop: 'pop 200ms ease-out',
        shake: 'shake 300ms ease-in-out',
      },
    },
  },
  plugins: [],
};

export default config;
