import { createSignal, For, Show, useContext } from 'solid-js'
import { grants, permissionGroups, withDependencies, type Permission } from '../../lib/access'
import { FormChanged } from '../../lib/drafts'
import Checkbox from '../Checkbox'
import { usePermission } from './Can'

export default function PermissionTree(props: { initial: Permission[] }) {
  const { can } = usePermission()
  const changed = useContext(FormChanged)
  const [selected, setSelected] = createSignal<Permission[]>(props.initial)
  function toggle(keys: Permission[], checked: boolean) {
    setSelected((previous) =>
      checked
        ? withDependencies([...previous, ...keys])
        : previous.filter((key) => !keys.includes(key)),
    )
    changed()
  }
  return (
    <fieldset class="grid gap-3 text-sm">
      <legend class="field-label mb-2">权限范围</legend>
      <For each={selected()}>{(key) => <input type="hidden" name="permissions" value={key} />}</For>
      <For each={permissionGroups}>
        {(group) => {
          const available = () => group.keys.filter(can)
          const count = () => available().filter((key) => selected().includes(key)).length
          return (
            <Show when={available().length}>
              <div class="grid gap-3 rounded-lg border border-border p-3">
                <label class="flex items-center gap-2 font-medium">
                  <Checkbox
                    label={group.label + '全选'}
                    checked={
                      count() === 0
                        ? false
                        : count() === available().length
                          ? true
                          : 'indeterminate'
                    }
                    change={(value) => toggle(available(), value)}
                  />
                  {group.label}
                  <span class="muted ml-auto text-xs tabular-nums">
                    {count()} / {available().length}
                  </span>
                </label>
                <div class="grid grid-cols-2 gap-2">
                  <For each={available()}>
                    {(key) => (
                      <label class="flex items-center gap-2">
                        <Checkbox
                          label={grants[key]}
                          checked={selected().includes(key)}
                          change={(value) =>
                            toggle(!value && key === group.read ? available() : [key], value)
                          }
                        />
                        {grants[key]}
                      </label>
                    )}
                  </For>
                </div>
              </div>
            </Show>
          )
        }}
      </For>
    </fieldset>
  )
}
