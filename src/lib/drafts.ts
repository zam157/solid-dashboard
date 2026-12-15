import { createContext, createEffect, createSignal, onSettled, useContext } from 'solid-js'

type Status = { dirty: boolean; pending: boolean }
export const PageContext = createContext<{
  fresh: boolean
  report: (key: symbol, status?: Status) => void
} | null>(null)
export const FormChanged = createContext<() => void>(() => {})

export function createDraftRegistry() {
  const [entries, setEntries] = createSignal(new Map<symbol, Status & { path: string }>())
  function report(path: string, key: symbol, status?: Status) {
    setEntries((previous) => {
      const current = previous.get(key)
      if (current?.dirty === status?.dirty && current?.pending === status?.pending) return previous
      const next = new Map(previous)
      if (status) next.set(key, { path, ...status })
      else next.delete(key)
      return next
    })
  }
  const has = (path: string, flag: keyof Status) =>
    Array.from(entries().values()).some((form) => form.path === path && form[flag])
  createEffect(
    () => Array.from(entries().values()).some((form) => form.dirty),
    (dirty) => {
      if (!dirty) return
      const warn = (event: BeforeUnloadEvent) => {
        if (document.body.hidden) return
        event.preventDefault()
      }
      window.addEventListener('beforeunload', warn)
      return () => window.removeEventListener('beforeunload', warn)
    },
  )
  return {
    report,
    dirty: (path: string) => has(path, 'dirty'),
    pending: (path: string) => has(path, 'pending'),
  }
}

function snapshot(form: HTMLFormElement) {
  const values = new FormData(form)
  for (const field of form.querySelectorAll<HTMLInputElement>(
    'input[type="password"],input[type="file"]',
  ))
    values.delete(field.name)
  return JSON.stringify([...values])
}

export function useFormDraft(onDirty: (value: boolean) => void) {
  const page = useContext(PageContext)
  const key = Symbol()
  let form: HTMLFormElement
  let initial: string
  let pending = false
  let disposed = false
  function update() {
    if (disposed || initial === undefined) return
    const dirty =
      snapshot(form) !== initial ||
      Array.from(
        form.querySelectorAll<HTMLInputElement>('input[type="password"],input[type="file"]'),
      ).some((input) => input.value !== '')
    onDirty(dirty)
    page?.report(key, dirty || pending ? { dirty, pending } : undefined)
  }
  onSettled(() => {
    initial = snapshot(form)
    return () => {
      disposed = true
      page?.report(key)
    }
  })
  return {
    ref: (element: HTMLFormElement) => {
      form = element
    },
    update,
    start() {
      pending = true
      update()
      return snapshot(form)
    },
    finish(saved?: string) {
      pending = false
      if (saved !== undefined) initial = saved
      update()
    },
  }
}
