import { symbols, type Rule } from 'unocss'
import type { Theme } from '@unocss/preset-wind4'

// https://ui.shadcn.com/docs/utils/scroll-fade
const reveal = 'var(--scroll-fade-reveal, 96px)'
const size = (edge: string) =>
  `var(--scroll-fade-${edge}-size, var(--scroll-fade-size, min(12%, 40px)))`
const start = (edge: string) => edge === 't' || edge === 's'

export const scrollFadeCSS = `
@property --scroll-fade-mask { syntax: "*"; inherits: false; }
${['t', 'b', 's', 'e']
  .map(
    (edge) => `
@property --scroll-fade-${edge} {
  syntax: "<length-percentage>";
  inherits: false;
  initial-value: 0px;
}
@keyframes scroll-fade-reveal-${edge} {
  from { --scroll-fade-${edge}: ${start(edge) ? '0px' : size(edge)}; }
  to { --scroll-fade-${edge}: ${start(edge) ? size(edge) : '0px'}; }
}`,
  )
  .join('')}
`

export const scrollFadeRules: Rule<Theme>[] = [
  ['scroll-fade-none', { '--scroll-fade-mask': 'none' }],
  [
    /^scroll-fade-([tbse]-)?(\d+|\[[^;{}\]]+\])$/,
    ([, edge = '', value]) => ({
      [`--scroll-fade-${edge}size`]: value.startsWith('[')
        ? value.slice(1, -1).replaceAll('_', ' ')
        : `calc(var(--spacing, 0.25rem) * ${value})`,
    }),
  ],
  [
    /^scroll-fade(?:-([xytblrse]))?$/,
    function* ([, mode = 'y']) {
      const vertical = 'ytb'.includes(mode)
      const logical = 'xse'.includes(mode)
      const axis = vertical ? 'y' : logical ? 'inline' : 'x'
      const edges =
        mode === 'y'
          ? ['t', 'b']
          : mode === 'x'
            ? ['s', 'e']
            : [mode === 'l' ? 's' : mode === 'r' ? 'e' : mode]
      const first = vertical ? 't' : 's'
      const last = vertical ? 'b' : 'e'
      const gradient = (direction: string) =>
        `linear-gradient(to ${direction}, transparent 0, black var(--scroll-fade-${first}, 0px), black calc(100% - var(--scroll-fade-${last}, 0px)), transparent 100%)`
      const variable = vertical ? '--scroll-fade-block' : '--scroll-fade-inline'
      const mask = `var(--scroll-fade-mask, var(${variable}))`
      yield {
        [variable]: gradient(vertical ? 'bottom' : 'right'),
        '-webkit-mask-image': mask,
        'mask-image': mask,
        'mask-repeat': 'no-repeat',
        'mask-composite': 'intersect',
      }
      if (logical)
        yield {
          [symbols.selector]: (selector: string) => selector + ':dir(rtl)',
          [variable]: gradient('left'),
        }
      yield {
        [symbols.parent]: '@supports (animation-timeline: scroll())',
        animation: edges.map((e) => `scroll-fade-reveal-${e} 1ms ease-in-out both`).join(', '),
        'animation-timeline': `scroll(self ${axis})`,
        'animation-range': edges
          .map((e) => (start(e) ? `0px ${reveal}` : `calc(100% - ${reveal}) 100%`))
          .join(', '),
      }
      yield {
        [symbols.parent]: '@supports not (animation-timeline: scroll())',
        ...Object.fromEntries(edges.map((e) => ['--scroll-fade-' + e, size(e)])),
      }
    },
  ],
]
