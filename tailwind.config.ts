import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0A0F14',
        panel: '#111821',
        elevated: '#18222F',
        ink: '#E6EDF5',
        muted: '#8FA1B5',
        tech: '#243242',
        signal: {
          DEFAULT: '#0EA5E9',
          hover: '#38BDF8',
          ink: '#04131D',
        },
        status: {
          success: '#22C55E',
          warning: '#F59E0B',
          danger: '#EF4444',
        },
      },
      fontFamily: {
        display: ["'Space Grotesk'", 'system-ui', 'sans-serif'],
        sans: ["'Inter'", 'system-ui', 'sans-serif'],
        mono: ["'IBM Plex Mono'", 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
