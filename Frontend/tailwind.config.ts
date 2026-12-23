import type { Config } from "tailwindcss";
// import animations from '@midudev/tailwind-animations';

const paddle = {
  50: '#fff3ef', 100: '#ffe2d9', 200: '#ffc2b0', 300: '#ff9b80', 400: '#ff7252',
  500: '#ff4d2e', 600: '#ec3a1b', 700: '#c52d13', 800: '#8f2412', 900: '#3a120b', 950: '#200a06',
};
const ball = {
  50: '#fffbea', 100: '#fff3c4', 200: '#ffe78a', 300: '#ffdb5c', 400: '#ffd23f',
  500: '#f5c518', 600: '#d9a90b', 700: '#a87f08', 800: '#6e530a', 900: '#3d2e07', 950: '#211804',
};
const neutral = {
  50: '#f6f6f7', 100: '#e8e9eb', 200: '#d0d2d6', 300: '#aeb1b8', 400: '#8a8e97',
  500: '#6b6f78', 600: '#4a4e57', 700: '#2a2e36', 800: '#1d2026', 900: '#14161a', 950: '#0a0b0d',
};

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic":
          "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
      // PongPlay colour system: a table-tennis court at night.
      // Near-black, one paddle-red accent, the ball's yellow for highlights.
      // The old violet/purple/cyan/blue classes are mapped onto the accent, so
      // every screen gets the same identity without rewriting each one.
      colors: {
        brand: {
          bg: '#0a0b0d',       // page and sidebar background
          panel: '#121418e6',  // translucent panels
          surface: '#14161a',  // cards
          raised: '#1d2026',   // buttons and raised cards
          line: '#2a2e36',     // borders, court lines
          accent: '#ff4d2e',   // paddle red: primary actions
          cyan: '#ffd23f',     // ball yellow: highlights
          pink: '#ffd23f',     // key hints in games
          track: '#1d2026',    // progress-bar track
        },
        violet: paddle, purple: paddle, indigo: paddle, fuchsia: paddle,
        cyan: ball, sky: paddle, blue: paddle,
        gray: neutral, slate: neutral,
      },
      keyframes: {
        'gradient-rotate': {
          '0%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
          '100%': { backgroundPosition: '0% 50%' },
        },
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        rotateY: {
          '0%': { transform: 'rotateY(0deg)' },
          '100%': { transform: 'rotateY(360deg)' },
        },
      },
      animation: {
        'gradient-rotate': 'gradient-rotate 3s ease infinite',
        fadeIn: 'fadeIn 1s ease-in-out',
        'rotate-y': 'rotateY 1s ease-in-out',
        pulsing: 'pulsing 1s infinite', // Set animation to repeat infinitely
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
};

export default config;
