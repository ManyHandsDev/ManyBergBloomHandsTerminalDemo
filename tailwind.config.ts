import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './core/**/*.{ts,tsx}',
    './functions/**/*.{ts,tsx}',
    './widgets/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        bb: {
          bg:        '#000000',
          'bg-alt':  '#0a0a0a',
          'bg-row':  '#111111',
          'bg-hover':'#1a1a1a',
          border:    '#333333',
          green:     '#00FF00',
          amber:     '#FF8C00',
          red:       '#FF0000',
          blue:      '#4488FF',
          white:     '#FFFFFF',
          muted:     '#888888',
          'muted-2': '#555555',
          cyan:      '#00DDDD',
          yellow:    '#FFDD00',
        },
      },
      fontFamily: {
        mono: ['"SF Mono"', '"Cascadia Code"', '"Fira Code"', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.75rem' }],
        xs:    ['0.6875rem', { lineHeight: '0.875rem' }],
        sm:    ['0.75rem', { lineHeight: '1rem' }],
        base:  ['0.8125rem', { lineHeight: '1.125rem' }],
        lg:    ['0.875rem', { lineHeight: '1.25rem' }],
      },
      spacing: {
        'panel-gap': '2px',
        'cell-px': '6px',
        'cell-py': '2px',
      },
      borderRadius: {
        none: '0',
      },
    },
  },
  plugins: [],
};

export default config;
