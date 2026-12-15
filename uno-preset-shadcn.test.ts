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

test('scroll fades generate scroll timelines, logical edges, custom sizes and an opt-out', async () => {
  const uno = await createGenerator({ presets: [presetWind4(), presetShadcn()] })
  const { css, matched } = await uno.generate(
    'scroll-fade scroll-fade-y scroll-fade-x scroll-fade-l scroll-fade-r scroll-fade-t scroll-fade-b scroll-fade-s scroll-fade-e scroll-fade-6 scroll-fade-s-[15%] md:scroll-fade-none',
  )
  expect(matched.size).toBe(12)
  expect(css).toContain('@property --scroll-fade-s')
  expect(css).toContain('scroll(self inline)')
  expect(css).toContain('scroll(self y)')
  expect(css).toContain('scroll(self x)')
  expect(css).toContain('.scroll-fade-x:dir(rtl)')
  expect(css).toContain('--scroll-fade-size:calc(var(--spacing, 0.25rem) * 6)')
  expect(css).toContain('--scroll-fade-s-size:15%')
  expect(css).toContain('--scroll-fade-mask:none')
  expect(css).toContain('@supports not (animation-timeline: scroll())')
})
