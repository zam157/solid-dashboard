import { createEffect, createSignal, onSettled } from 'solid-js'

export const densities = { compact: '紧凑', normal: '标准', relaxed: '宽松' }
type Density = keyof typeof densities
export interface Layout {
  hidden: string[]
  widths: Record<string, number>
  density: Density
}
interface Preferences {
  layout: Layout
  views: { name: string; layout: Layout }[]
}
const defaults: Layout = { hidden: [], widths: {}, density: 'normal' }
export function cleanLayout(value: Partial<Layout> | null, columns: string[]): Layout {
  const hidden = columns.filter((id) => Array.isArray(value?.hidden) && value.hidden.includes(id))
  const widths: Record<string, number> = {}
  for (const id of columns) {
    const width = value?.widths?.[id]
    if (typeof width === 'number' && Number.isInteger(width) && width >= 96 && width <= 640)
      widths[id] = width
  }
  const density = value?.density
  return {
    hidden: hidden.length === columns.length ? [] : hidden,
    widths,
    density: density && Object.hasOwn(densities, density) ? density : 'normal',
  }
}

export function createViews(key: () => string, columns: () => string[]) {
  const [prefs, setPrefs] = createSignal<Preferences>({ layout: defaults, views: [] })
  const [local, setLocal] = createSignal(true)
  const [ready, setReady] = createSignal(false)
  onSettled(() => {
    try {
      const raw: Preferences = JSON.parse(localStorage.getItem(key()) ?? '{}')
      const views = Array.isArray(raw?.views)
        ? raw.views
            .filter((view) => typeof view?.name === 'string' && view.name.trim())
            .map((view) => ({ name: view.name, layout: cleanLayout(view.layout, columns()) }))
        : []
      setPrefs({ layout: cleanLayout(raw?.layout, columns()), views })
    } catch {
      // Ignore damaged records and keep the default layout.
    }
    setReady(true)
  })
  createEffect(
    () => (ready() ? { key: key(), value: JSON.stringify(prefs()) } : null),
    (entry) => {
      if (!entry) return
      try {
        localStorage.setItem(entry.key, entry.value)
        setLocal(true)
      } catch {
        setLocal(false)
      }
    },
  )
  const layout = () => prefs().layout
  function apply(next: Layout) {
    setPrefs((previous) => ({ ...previous, layout: next }))
  }
  function resize(id: string, width: number) {
    const widths = { ...layout().widths }
    if (width) widths[id] = Math.min(640, Math.max(96, Math.round(width)))
    else delete widths[id]
    apply({ ...layout(), widths })
  }
  function toggle(id: string, visible: boolean) {
    const hidden = visible ? layout().hidden.filter((key) => key !== id) : [...layout().hidden, id]
    if (hidden.length < columns().length) apply({ ...layout(), hidden })
  }
  function save(name: string) {
    setPrefs((previous) => ({
      ...previous,
      views: [
        ...previous.views.filter((view) => view.name !== name),
        { name, layout: previous.layout },
      ],
    }))
  }
  function remove(name: string) {
    setPrefs((previous) => ({
      ...previous,
      views: previous.views.filter((view) => view.name !== name),
    }))
  }
  return {
    layout,
    views: () => prefs().views,
    local,
    resize,
    toggle,
    save,
    remove,
    apply,
    reset: () => apply(defaults),
  }
}
export type Views = ReturnType<typeof createViews>
