import { icons as lucide } from '@iconify-json/lucide'
import { defineConfig, presetIcons, presetWind4 } from 'unocss'
import { presetShadcn } from './uno-preset-shadcn'

export default defineConfig({
  presets: [
    presetWind4({ preflights: { reset: true } }),
    presetShadcn(),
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
