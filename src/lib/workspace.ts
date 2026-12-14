import { FormError } from './forms'
import { createContext, createSignal, createEffect, useContext } from 'solid-js'
import { PageContext } from './drafts'
import type { Workspace } from './access'

export const WorkspaceContext = createContext<{
  state: () => Workspace
  remember: (id: string, name: string) => void
  save: (fields: FormData) => Promise<void>
}>()

export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('缺少工作区')
  return value
}

export async function submit(url: string, fields: FormData) {
  const response = await fetch(url, { method: 'POST', body: fields })
  if (response.status === 401 || response.status === 409) {
    document.body.hidden = true
    location.reload()
    throw new Error('账号或权限已变更，请重新登录')
  }
  const value = await response.json()
  if (!response.ok && value?.fields) throw new FormError(value.fields)
  if (!response.ok) throw new Error(value?.error || '请求失败，请重试')
  return value
}

let channel: BroadcastChannel | undefined

export function switchSession() {
  channel?.postMessage('changed')
  document.body.hidden = true
  location.replace('/')
}

export function watchSession(scope: string | null, expiresAt?: number) {
  channel = new BroadcastChannel('dashboard-session')
  let cancelled = false
  let checking = false
  const reload = () => {
    document.body.hidden = true
    location.reload()
  }
  const check = async () => {
    if (checking || document.hidden) return
    checking = true
    try {
      const result = await fetch('/api/session', { cache: 'no-store' })
      if (result.ok && (await result.json()) !== scope && !cancelled) reload()
    } catch {
      // Recheck when connectivity returns.
    } finally {
      checking = false
    }
  }
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) reload()
  }
  channel.onmessage = reload
  const poll = window.setInterval(check, 15000)
  const expiry = expiresAt
    ? window.setTimeout(reload, Math.max(0, expiresAt - Date.now()))
    : undefined
  window.addEventListener('focus', check)
  window.addEventListener('online', check)
  window.addEventListener('pageshow', restore)
  document.addEventListener('visibilitychange', check)
  return () => {
    cancelled = true
    channel?.close()
    channel = undefined
    clearInterval(poll)
    clearTimeout(expiry)
    window.removeEventListener('focus', check)
    window.removeEventListener('online', check)
    window.removeEventListener('pageshow', restore)
    document.removeEventListener('visibilitychange', check)
  }
}

export function useRead<T>(url: () => string, initial: (workspace: Workspace) => T | undefined) {
  const { state } = useWorkspace()
  const page = useContext(PageContext)
  const [result, setResult] = createSignal<{ value: T }>()
  const [pending, setPending] = createSignal(false)
  const [failed, setFailed] = createSignal(false)
  const [revision, setRevision] = createSignal(0)
  const data = () => (result() ? result()?.value : page?.fresh ? undefined : initial(state()))
  createEffect(
    () => ({ url: url(), snapshot: state(), revision: revision() }),
    ({ url, snapshot }) => {
      const controller = new AbortController()
      setPending(true)
      setFailed(false)
      fetch(url, {
        signal: controller.signal,
        headers: { 'x-workspace-scope': snapshot.actor.scope },
      })
        .then(async (response) => {
          if ([401, 403, 409].includes(response.status)) {
            document.body.hidden = true
            location.reload()
          }
          if (!response.ok) throw new Error('读取失败')
          const value = await response.json()
          if (!controller.signal.aborted) setResult({ value })
        })
        .catch(() => {
          if (!controller.signal.aborted) setFailed(true)
        })
        .finally(() => {
          if (!controller.signal.aborted) setPending(false)
        })
      return () => controller.abort()
    },
  )
  return { data, pending, failed, retry: () => setRevision((n) => n + 1) }
}
