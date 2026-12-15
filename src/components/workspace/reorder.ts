import { bindDrag, dragThreshold } from '@ui-sdk/core'
import { createSignal, onSettled } from 'solid-js'
import { animateChange, followPointer } from './tabMotion'
import type { TabState } from './tabState'

export function createTabReorder(state: TabState) {
  const [message, setMessage] = createSignal('')
  let stop: (() => void) | undefined
  onSettled(() => () => stop?.())

  function move(from: string, to: string) {
    state.move(from, to)
    onSettled(() => {
      const index = state.tabs().findIndex((tab) => tab.path === from)
      if (index >= 0) setMessage(state.tabs()[index].label + ' 已移至第 ' + (index + 1) + ' 位')
    })
  }

  function drag(event: PointerEvent, element: HTMLElement, from: string) {
    if (event.button !== 0 || !event.isPrimary || from === state.home.path) return
    const strip = element.closest<HTMLElement>('.workspace-strip')
    const source = element.closest<HTMLElement>('[data-tab-path]')
    if (!strip || !source) return
    stop?.()
    let target: string | undefined
    const preview = followPointer(strip, source, event)
    stop = bindDrag(element, event, {
      threshold: dragThreshold,
      cancelOnEscape: true,
      onMove: ({ x, y }) => {
        const bounds = strip.getBoundingClientRect()
        if (x < bounds.left + 24) strip.scrollLeft -= 16
        if (x > bounds.right - 24) strip.scrollLeft += 16
        const to = preview.hit(x, y, bounds)
        target = to && state.movable(from, to) ? to : undefined
        preview.move(x, target)
      },
      onEnd: (_, cancelled) => {
        if (!source.hasAttribute('data-dragging')) return
        const scrollLeft = strip.scrollLeft
        onSettled(() => {
          strip.scrollLeft = scrollLeft
        })
        animateChange(strip)
        preview.reset()
        if (target && !cancelled) move(from, target)
      },
    })
  }

  function keyboard(event: KeyboardEvent, element: HTMLElement, path: string) {
    if (!event.altKey || !event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    const index = state.tabs().findIndex((tab) => tab.path === path)
    const to = state.tabs()[index + (event.key === 'ArrowLeft' ? -1 : 1)]
    if (!to || !state.movable(path, to.path)) return
    const strip = element.closest<HTMLElement>('.workspace-strip')
    if (strip) animateChange(strip)
    move(path, to.path)
    onSettled(() => {
      element.focus({ preventScroll: true })
      element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    })
  }
  return { drag, keyboard, message }
}
