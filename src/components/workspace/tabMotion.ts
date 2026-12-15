import { onSettled } from 'solid-js'

const timing = { duration: 180, easing: 'cubic-bezier(.2,.7,.2,1)' }
const collapsed = { clipPath: 'inset(0 100% 0 0 round 0.375rem)' }
const expanded = { clipPath: 'inset(0 0% 0 0 round 0.375rem)' }
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const items = (strip: HTMLElement) =>
  Array.from(strip.querySelectorAll<HTMLElement>('[data-tab-path]'))

export function revealTab(item: HTMLElement) {
  if (!reduced()) item.animate?.([collapsed, expanded], timing)
}

export function bindTabWheel(strip: HTMLElement) {
  function wheel(event: WheelEvent) {
    if (
      event.defaultPrevented ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY)
    )
      return
    const max = strip.scrollWidth - strip.clientWidth
    if (max <= 0) return
    const direction = getComputedStyle(strip).direction === 'rtl' ? -1 : 1
    const position = strip.scrollLeft * direction
    if (event.deltaY < 0 ? position <= 0 : position >= max - 0.5) return
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1
    event.preventDefault()
    strip.scrollLeft += direction * event.deltaY * unit
  }
  strip.addEventListener('wheel', wheel, { passive: false })
  return () => strip.removeEventListener('wheel', wheel)
}

// Measure before the keyed list changes. Only the tab headers move, never the cached panels.
export function animateChange(strip: HTMLElement, closing: string[] = []) {
  if (!strip.animate || reduced()) return
  const before = new Map<HTMLElement, number>()
  const bounds = strip.getBoundingClientRect()
  for (const item of items(strip)) {
    const rect = item.getBoundingClientRect()
    before.set(item, rect.left)
    if (
      !closing.includes(item.dataset.tabPath!) ||
      rect.right <= bounds.left ||
      rect.left >= bounds.right
    )
      continue
    // Let the tab leave the accessibility tree immediately, even during a multi-close.
    const copy = item.cloneNode(true) as HTMLElement
    copy.inert = true
    copy.removeAttribute('data-tab-path')
    for (const child of copy.querySelectorAll('[id]')) child.removeAttribute('id')
    Object.assign(copy.style, {
      position: 'absolute',
      left: rect.left - bounds.left + 'px',
      top: rect.top - bounds.top + 'px',
      width: rect.width + 'px',
      height: rect.height + 'px',
    })
    strip.parentElement?.append(copy)
    const exit = copy.animate([expanded, collapsed], { ...timing, fill: 'forwards' })
    exit.onfinish = exit.oncancel = () => copy.remove()
  }
  onSettled(() => {
    for (const item of items(strip)) {
      const left = before.get(item)
      if (left === undefined) continue
      const delta = left - item.offsetLeft - bounds.left + strip.scrollLeft
      if (Math.abs(delta) > 0.5)
        item.animate([{ transform: `translateX(${delta}px)` }, { transform: 'none' }], timing)
    }
  })
}

export function followPointer(strip: HTMLElement, source: HTMLElement, event: PointerEvent) {
  const origin = event.clientX + strip.scrollLeft
  const siblings = items(strip)
  const index = siblings.indexOf(source)
  const gap = parseFloat(getComputedStyle(strip).columnGap)
  const distance = source.offsetWidth + gap
  return {
    hit(x: number, y: number, bounds: DOMRect) {
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) return
      // Hit-test the original slots so animated siblings cannot change the drop target.
      const local = x - bounds.left + strip.scrollLeft + gap / 2
      return siblings.find(
        (item) => local >= item.offsetLeft && local < item.offsetLeft + item.offsetWidth + gap,
      )?.dataset.tabPath
    },
    move(x: number, to?: string) {
      const target = siblings.findIndex((item) => item.dataset.tabPath === to)
      source.dataset.dragging = ''
      const shift = x + strip.scrollLeft - origin
      const last = siblings[siblings.length - 1]
      source.style.translate =
        Math.max(-source.offsetLeft, Math.min(shift, last.offsetLeft - source.offsetLeft)) + 'px'
      siblings.forEach((item, i) => {
        if (item === source) return
        const offset =
          target < 0
            ? 0
            : i > index && i <= target
              ? -distance
              : i < index && i >= target
                ? distance
                : 0
        item.style.translate = offset ? offset + 'px' : ''
      })
    },
    reset() {
      for (const item of siblings) {
        item.style.translate = ''
        delete item.dataset.dragging
      }
    },
  }
}
