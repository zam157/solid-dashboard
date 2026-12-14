import { createMemo, createSignal } from 'solid-js'
import { createDraftRegistry } from '../../lib/drafts'
import type { WorkspaceTab } from './WorkspaceTabs'

export type TabState = ReturnType<typeof createTabState>
export type CloseMode = 'close' | 'others' | 'right'
interface CachedPage {
  tab: WorkspaceTab
  fresh: boolean
}

export function createTabState(props: {
  home: WorkspaceTab
  current?: WorkspaceTab
  cacheLimit?: number
}) {
  const forms = createDraftRegistry()
  const active = () => props.current?.path
  const [pins, setPins] = createSignal<string[]>([])
  const pinned = (path: string) => path === props.home.path || pins().includes(path)
  const [opened, setOpened] = createSignal<WorkspaceTab[]>((previous = []) => {
    const tab = props.current
    if (!tab || previous.some((item) => item.path === tab.path)) return previous
    return [...previous, tab]
  })
  const tabs = createMemo(() => [
    props.home,
    ...opened().filter((tab) => tab.path !== props.home.path && pinned(tab.path)),
    ...opened().filter((tab) => !pinned(tab.path)),
  ])
  const limit = () => Math.max(1, props.cacheLimit ?? 10)
  const [cache, setCache] = createSignal<CachedPage[]>((previous) => {
    const current = active()
    const next = (previous ?? []).filter((item) => opened().includes(item.tab))
    const tab = opened().find((item) => item.path === current)
    if (tab) {
      const index = next.findIndex((item) => item.tab === tab)
      next.push(index < 0 ? { tab, fresh: previous !== undefined } : next.splice(index, 1)[0])
    }
    while (next.length > limit()) {
      const index = next.findIndex(
        ({ tab: { path } }) =>
          path !== current && !pinned(path) && !forms.dirty(path) && !forms.pending(path),
      )
      if (index < 0) break
      next.splice(index, 1)
    }
    return next
  })
  function restore(saved: WorkspaceTab[], fixed: string[]) {
    // Keep any already mounted page objects, including the explicit URL.
    setOpened((live) => {
      const merged = new Map(saved.map((tab) => [tab.path, tab]))
      for (const tab of live) merged.set(tab.path, tab)
      return [...merged.values()]
    })
    setPins(fixed)
  }
  function movable(from: string, to: string) {
    return (
      from !== to &&
      from !== props.home.path &&
      to !== props.home.path &&
      pinned(from) === pinned(to)
    )
  }
  function move(from: string, to: string) {
    if (!movable(from, to)) return
    const list = [...opened()]
    const source = list.findIndex((tab) => tab.path === from)
    const target = list.findIndex((tab) => tab.path === to)
    if (source < 0 || target < 0) return
    list.splice(target, 0, ...list.splice(source, 1))
    setOpened(list)
  }
  function targets(path: string, mode: CloseMode) {
    const index = tabs().findIndex((tab) => tab.path === path)
    if (index < 0) return []
    return tabs().filter(
      (tab, i) =>
        !pinned(tab.path) &&
        (mode === 'others' ? i !== index : mode === 'right' ? i > index : i === index),
    )
  }
  function togglePin(path: string) {
    if (path === props.home.path) return
    setPins((items) =>
      items.includes(path) ? items.filter((id) => id !== path) : [...items, path],
    )
  }
  function refresh(path: string) {
    setCache((items) =>
      items.map((item) => (item.tab.path === path ? { tab: item.tab, fresh: true } : item)),
    )
  }
  function remove(items: WorkspaceTab[]) {
    setOpened((previous) => previous.filter((tab) => !items.includes(tab)))
  }
  return {
    get home() {
      return props.home
    },
    restore,
    move,
    movable,
    active,
    tabs,
    cache,
    overLimit: () => cache().length > limit(),
    forms,
    pinned,
    targets,
    togglePin,
    refresh,
    remove,
  }
}
