import { createContext, useContext } from 'solid-js'
import type { Workspace } from './access'

export const WorkspaceContext = createContext<{
  state: () => Workspace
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
    location.reload()
    throw new Error('账号或权限已变更，请重新登录')
  }
  const value = await response.json()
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
