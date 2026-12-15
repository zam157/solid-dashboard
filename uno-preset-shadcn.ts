import { scrollFadeCSS, scrollFadeRules } from './uno-scroll-fade.ts'
import type { Theme } from '@unocss/preset-wind4'
import type { Preset } from 'unocss'

// Neutral — https://ui.shadcn.com/docs/theming
const neutral = {
  background: 'light-dark(oklch(1 0 0), oklch(0.145 0 0))',
  foreground: 'light-dark(oklch(0.145 0 0), oklch(0.985 0 0))',
  card: 'light-dark(oklch(1 0 0), oklch(0.205 0 0))',
  'card-foreground': 'light-dark(oklch(0.145 0 0), oklch(0.985 0 0))',
  popover: 'light-dark(oklch(1 0 0), oklch(0.205 0 0))',
  'popover-foreground': 'light-dark(oklch(0.145 0 0), oklch(0.985 0 0))',
  primary: 'light-dark(oklch(0.205 0 0), oklch(0.922 0 0))',
  'primary-foreground': 'light-dark(oklch(0.985 0 0), oklch(0.205 0 0))',
  secondary: 'light-dark(oklch(0.97 0 0), oklch(0.269 0 0))',
  'secondary-foreground': 'light-dark(oklch(0.205 0 0), oklch(0.985 0 0))',
  muted: 'light-dark(oklch(0.97 0 0), oklch(0.269 0 0))',
  'muted-foreground': 'light-dark(oklch(0.556 0 0), oklch(0.708 0 0))',
  accent: 'light-dark(oklch(0.97 0 0), oklch(0.269 0 0))',
  'accent-foreground': 'light-dark(oklch(0.205 0 0), oklch(0.985 0 0))',
  destructive: 'light-dark(oklch(0.577 0.245 27.325), oklch(0.704 0.191 22.216))',
  border: 'light-dark(oklch(0.922 0 0), oklch(1 0 0 / 10%))',
  input: 'light-dark(oklch(0.922 0 0), oklch(1 0 0 / 15%))',
  ring: 'light-dark(oklch(0.708 0 0), oklch(0.556 0 0))',
  'chart-1': 'light-dark(oklch(0.646 0.222 41.116), oklch(0.488 0.243 264.376))',
  'chart-2': 'light-dark(oklch(0.6 0.118 184.704), oklch(0.696 0.17 162.48))',
  'chart-3': 'light-dark(oklch(0.398 0.07 227.392), oklch(0.769 0.188 70.08))',
  'chart-4': 'light-dark(oklch(0.828 0.189 84.429), oklch(0.627 0.265 303.9))',
  'chart-5': 'light-dark(oklch(0.769 0.188 70.08), oklch(0.645 0.246 16.439))',
  sidebar: 'light-dark(oklch(0.985 0 0), oklch(0.205 0 0))',
  'sidebar-foreground': 'light-dark(oklch(0.145 0 0), oklch(0.985 0 0))',
  'sidebar-primary': 'light-dark(oklch(0.205 0 0), oklch(0.488 0.243 264.376))',
  'sidebar-primary-foreground': 'light-dark(oklch(0.985 0 0), oklch(0.985 0 0))',
  'sidebar-accent': 'light-dark(oklch(0.97 0 0), oklch(0.269 0 0))',
  'sidebar-accent-foreground': 'light-dark(oklch(0.205 0 0), oklch(0.985 0 0))',
  'sidebar-border': 'light-dark(oklch(0.922 0 0), oklch(1 0 0 / 10%))',
  'sidebar-ring': 'light-dark(oklch(0.708 0 0), oklch(0.556 0 0))',
}

interface ShadcnOptions {
  radius?: string
  colors?: Record<string, string>
}

export function presetShadcn({ radius = '0.625rem', colors }: ShadcnOptions = {}): Preset<Theme> {
  const palette = { ...neutral, ...colors }
  const variables = Object.entries(palette)
    .map(([name, value]) => `--${name}:${value};`)
    .join('')

  return {
    name: 'shadcn',
    rules: scrollFadeRules,
    preflights: [
      {
        getCSS: () => `
          ${scrollFadeCSS}
          :root {
            color-scheme: light dark;
            --radius: ${radius};
            ${variables}
          }
          :root[data-theme="light"] { color-scheme: light; }
          :root[data-theme="dark"] { color-scheme: dark; }
        `,
      },
    ],
    theme: {
      colors: Object.fromEntries(Object.keys(palette).map((name) => [name, `var(--${name})`])),
      radius: {
        sm: 'calc(var(--radius) * 0.6)',
        md: 'calc(var(--radius) * 0.8)',
        lg: 'var(--radius)',
        xl: 'calc(var(--radius) * 1.4)',
        '2xl': 'calc(var(--radius) * 1.8)',
        '3xl': 'calc(var(--radius) * 2.2)',
        '4xl': 'calc(var(--radius) * 2.6)',
      },
    },
  }
}
