import { createEffect, createSignal, onSettled } from 'solid-js'
import { can, type Principal } from '../../lib/access'
import type { TabState } from './tabState'
import type { WorkspaceTab } from './WorkspaceTabs'

type Saved = { tabs: string[]; fixed: string[]; recent: string[] }
const tabLimit = 50
const recentLimit = 8
const memberPath = /^\/users\/([\w-]{1,80})$/

function paths(value: unknown, limit: number) {
  if (!Array.isArray(value)) return []
  return [...new Set(value.filter((path): path is string => typeof path === 'string'))].slice(
    0,
    limit,
  )
}

function read(key: string): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {
      tabs: paths(raw.tabs, tabLimit),
      fixed: paths(raw.fixed, tabLimit),
      recent: paths(raw.recent, recentLimit),
    }
  } catch {
    return { tabs: [], fixed: [], recent: [] }
  }
}

export function createHistory(
  state: TabState,
  actor: () => Principal,
  pages: () => WorkspaceTab[],
  member: (id: string, name: string) => WorkspaceTab,
) {
  const [ready, setReady] = createSignal(false)
  const [recent, setRecent] = createSignal<WorkspaceTab[]>((previous = []) => {
    const current = state.tabs().find((tab) => tab.path === state.active())
    if (!current || current === previous[0]) return previous
    return [current, ...previous.filter((tab) => tab.path !== current.path)].slice(0, recentLimit)
  })
  const storageKey = () => 'dashboard:workspace:v1:' + actor().id
  onSettled(() => {
    const controller = new AbortController()
    const saved = read(storageKey())
    const catalog = new Map(pages().map((tab) => [tab.path, tab]))
    const ids = new Set<string>()
    if (can(actor(), 'users.read')) {
      for (const path of [...saved.tabs, ...saved.recent]) {
        const id = memberPath.exec(path)?.[1]
        if (id) ids.add(id)
      }
    }
    function restore() {
      const resolve = (list: string[]) => list.flatMap((path) => catalog.get(path) ?? [])
      const tabs = resolve(saved.tabs)
      state.restore(
        tabs,
        saved.fixed.filter((path) => tabs.some((tab) => tab.path === path)),
      )
      setRecent((live) =>
        [
          ...live,
          ...resolve(saved.recent).filter((tab) => !live.some((item) => item.path === tab.path)),
        ].slice(0, recentLimit),
      )
      setReady(true)
    }
    if (!ids.size) restore()
    else {
      const query = new URLSearchParams()
      for (const id of ids) query.append('id', id)
      fetch('/api/member-names?' + query, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        headers: { 'x-workspace-scope': actor().scope },
      })
        .then(async (response) => {
          if ([401, 403, 409].includes(response.status)) {
            document.body.hidden = true
            location.reload()
            return
          }
          if (!response.ok) return
          const rows: { id: string; name: string }[] = await response.json()
          if (controller.signal.aborted) return
          for (const row of rows) {
            const tab = member(row.id, row.name)
            catalog.set(tab.path, tab)
          }
        })
        .catch(() => {
          // Unverified member links stay out of the workspace.
        })
        .finally(() => {
          if (!controller.signal.aborted) restore()
        })
    }
    return () => controller.abort()
  })
  createEffect(
    () => {
      if (!ready()) return
      const allowed = new Set(pages().map((tab) => tab.path))
      const valid = (path: string) =>
        allowed.has(path) || (can(actor(), 'users.read') && memberPath.test(path))
      const tabs = state
        .tabs()
        .map((tab) => tab.path)
        .filter(valid)
        .slice(0, tabLimit)
      const saved: Saved = {
        tabs,
        fixed: tabs.filter(state.pinned),
        recent: recent()
          .map((tab) => tab.path)
          .filter(valid),
      }
      return { key: storageKey(), value: JSON.stringify(saved) }
    },
    (snapshot) => {
      if (!snapshot) return
      try {
        localStorage.setItem(snapshot.key, snapshot.value)
      } catch {
        // Private browsing or quota limits should not block in-memory navigation.
      }
    },
  )
  return recent
}
