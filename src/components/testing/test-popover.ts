import { onTestFinished, vi } from 'vitest'
export function stubPopover() {
  // jsdom doesn't lay out open popovers or implement scrolling.
  const original = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView')
  Element.prototype.scrollIntoView = vi.fn()
  const style = document.createElement('style')
  style.textContent = '[popover][data-open] { display: block !important }'
  document.head.append(style)
  onTestFinished(() => {
    style.remove()
    if (original) Object.defineProperty(Element.prototype, 'scrollIntoView', original)
    else Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })
}
