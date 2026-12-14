import { Show, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { can, type Permission } from '../../lib/access'
import { useWorkspace } from '../../lib/workspace'

type Rule =
  | { permission: Permission }
  | { any: readonly Permission[] }
  | { all: readonly Permission[] }

export function usePermission() {
  const { state } = useWorkspace()
  const check = (key: Permission) => can(state().actor, key)
  return {
    can: check,
    any: (keys: readonly Permission[]) => keys.some(check),
    all: (keys: readonly Permission[]) => keys.length > 0 && keys.every(check),
  }
}

export function Can(props: ParentProps<Rule & { fallback?: JSX.Element }>) {
  const access = usePermission()
  const allowed = () =>
    'permission' in props
      ? access.can(props.permission)
      : 'any' in props
        ? access.any(props.any)
        : access.all(props.all)
  return (
    <Show when={allowed()} fallback={props.fallback}>
      {props.children}
    </Show>
  )
}
