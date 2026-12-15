import { Field, FieldControl, FieldLabel, FieldError } from '@ui-sdk/solid/field'
import { Select, SelectOptions } from '../select/Select'
import { For, Show, createMemo, createSignal, useContext, onSettled } from 'solid-js'

import { FieldFeedback } from '../account-form/useForm'
import { FormChanged } from '../../lib/drafts'

interface Role {
  id: string
  name: string
}

export default function RolePicker(props: { roles: Role[]; value?: string }) {
  const feedback = useContext(FieldFeedback)
  const changed = useContext(FormChanged)
  const items = createMemo(() => props.roles.map((role) => ({ value: role.id, label: role.name })))
  const [initialValue, setInitialValue] = createSignal<string>()

  // Keep the SSR form usable before hydration and carry the native selection over.
  let nativeSelect: HTMLSelectElement | undefined
  onSettled(() => {
    setInitialValue(nativeSelect?.value ?? '')
  })

  return (
    <Show
      when={initialValue() !== undefined}
      fallback={
        <Field class="grid gap-2">
          <FieldLabel class="field-label">角色</FieldLabel>
          <FieldControl
            class="field-control"
            name="role"
            required
            ref={(control) => {
              if (control instanceof HTMLSelectElement) nativeSelect = control
            }}
            render={(controlProps) => (
              <select {...controlProps}>
                <For each={items()} keyed={(item) => item.value}>
                  {(item) => (
                    <option selected={props.value === item().value} value={item().value}>
                      {item().label}
                    </option>
                  )}
                </For>
              </select>
            )}
          />
        </Field>
      }
    >
      <Field class="grid gap-2" invalid={feedback('role') ? true : undefined}>
        <FieldLabel class="field-label">角色</FieldLabel>
        <Select
          onValueChange={changed}
          name="role"
          items={items()}
          defaultValue={initialValue() || undefined}
          required
        >
          <SelectOptions items={items()} />
        </Select>
        <Show when={feedback('role')}>
          <FieldError match class="field-error" role="alert">
            {feedback('role')}
          </FieldError>
        </Show>
      </Field>
    </Show>
  )
}
