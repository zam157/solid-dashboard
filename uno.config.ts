import { menuIcons } from './src/lib/menu'
import { icons as lucide } from '@iconify-json/lucide'
import { defineConfig, presetIcons, presetWind4 } from 'unocss'
import { presetShadcn } from './uno-preset-shadcn'

export default defineConfig({
  safelist: Object.keys(menuIcons),
  presets: [
    presetWind4({ preflights: { reset: true } }),
    presetShadcn({
      colors: {
        'muted-foreground': 'light-dark(oklch(0.53 0 0), oklch(0.708 0 0))',
        'primary-hover': 'color-mix(in oklch, var(--primary), var(--primary-foreground) 14%)',
        'destructive-foreground': 'light-dark(oklch(0.985 0 0), oklch(0.205 0 0))',
        positive: 'light-dark(#047857, #5cdbad)',
        'control-outline': 'light-dark(oklch(0.57 0 0), oklch(0.68 0 0))',
        'sidebar-muted-foreground': 'var(--muted-foreground)',
        'sidebar-primary': 'var(--primary)',
        'sidebar-primary-foreground': 'var(--primary-foreground)',
        'chart-1': 'light-dark(#2563eb, #699bff)',
        'chart-2': 'light-dark(#0d9488, #43cfb1)',
        'chart-3': 'oklch(0.439 0 0)',
        'chart-4': 'oklch(0.371 0 0)',
        'chart-5': 'oklch(0.269 0 0)',
      },
    }),
    presetIcons({
      collections: { lucide: () => lucide },
      extraProperties: { display: 'inline-block', 'forced-color-adjust': 'none' },
    }),
  ],
  shortcuts: {
    panel: 'rounded-xl border border-border bg-card text-card-foreground',
    'button-primary': 'bg-primary text-primary-foreground',
  },
  outputToCssLayers: { allLayers: true },
})
