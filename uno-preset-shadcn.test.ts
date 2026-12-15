import { createGenerator, presetWind4 } from 'unocss'
import { expect, test } from 'vitest'
import { presetShadcn } from './uno-preset-shadcn'

test('semantic utilities use the same variables as custom CSS', async () => {
  const uno = await createGenerator({
    presets: [
      presetWind4(),
      presetShadcn({
        colors: {
          primary: 'light-dark(red, pink)',
          warning: 'gold',
          'warning-foreground': 'black',
        },
      }),
    ],
  })
  const { css } = await uno.generate(
    'bg-primary/90 bg-warning text-warning-foreground border-sidebar-border ring-ring',
  )
  expect(css).toContain('--primary:light-dark(red, pink)')
  expect(css).toContain('--warning:gold')
  expect(css).toContain('var(--primary) 90%')
  for (const token of ['warning', 'warning-foreground', 'sidebar-border', 'ring']) {
    expect(css).toContain(`var(--${token})`)
  }
})

test('Wind4 scales all seven rounded utilities from the configured radius', async () => {
  const uno = await createGenerator({ presets: [presetWind4(), presetShadcn({ radius: '1rem' })] })
  const sizes = ['sm', 'md', 'lg', 'xl', '2xl', '3xl', '4xl']
  const { css } = await uno.generate(sizes.map((size) => `rounded-${size}`).join(' '))
  expect(css).toContain('--radius: 1rem')
  for (const size of sizes) {
    expect(css).toContain(`var(--radius-${size})`)
  }
  expect(css).toContain('--radius-4xl: calc(var(--radius) * 2.6)')
})
