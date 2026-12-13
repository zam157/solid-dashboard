import { Checkbox, CheckboxIndicator } from '@ui-sdk/solid/checkbox'
import { Button } from '@ui-sdk/solid/button'
import { Field, FieldLabel } from '@ui-sdk/solid/field'
import { Input } from '@ui-sdk/solid/input'
import { createSignal, Show, type ParentProps } from 'solid-js'
import { submit, switchSession, useWorkspace } from '../lib/workspace'

export function TextField(props: {
  name: string
  label: string
  type?: 'text' | 'email' | 'password'
  autocomplete?: string
  value?: string
  optional?: boolean
  max?: number
}) {
  return (
    <Field class="grid min-w-0 gap-1.5" name={props.name}>
      <FieldLabel class="field-label">{props.label}</FieldLabel>
      <Input
        class="field-control"
        type={props.type ?? 'text'}
        defaultValue={props.value}
        required={!props.optional}
        autocomplete={props.autocomplete}
        maxlength={props.max ?? 80}
        minlength={props.type === 'password' ? 12 : undefined}
      />
    </Field>
  )
}

export function PasswordField() {
  return (
    <TextField
      name="password"
      type="password"
      label="新密码（至少 12 位）"
      max={128}
      autocomplete="new-password"
    />
  )
}

export function SubmitForm(
  props: ParentProps<{
    path: string
    label: string
    onSave?: (form: FormData) => Promise<void>
    wide?: boolean
    secondary?: boolean
    compact?: boolean
  }>,
) {
  const [pending, setPending] = createSignal(false)
  const [error, setError] = createSignal('')
  const [saved, setSaved] = createSignal(false)
  return (
    <form
      class={props.compact ? 'flex items-center gap-2' : 'grid gap-3'}
      method="post"
      action={props.path}
      onInput={() => setSaved(false)}
      onSubmit={async (event) => {
        event.preventDefault()
        if (pending()) return
        const form = event.currentTarget
        setPending(true)
        setError('')
        setSaved(false)
        try {
          const fields = new FormData(form)
          if (!props.onSave) {
            await submit(props.path, fields)
            return switchSession()
          }
          await props.onSave(fields)
          for (const input of form.querySelectorAll<HTMLInputElement>('input[type="password"]'))
            input.value = ''
          setSaved(true)
        } catch (error) {
          setError(error instanceof Error ? error.message : '操作失败，请重试')
        } finally {
          setPending(false)
        }
      }}
    >
      {props.children}
      <Show when={error()}>
        <p class="field-error" role="alert">
          {error()}
        </p>
      </Show>
      <div class="flex items-center gap-3">
        <Button
          type="submit"
          class={[
            'button gap-2',
            props.secondary ? 'button-secondary' : 'button-primary',
            { 'button-sm': props.compact, 'w-full': props.wide },
          ]}
          disabled={pending()}
        >
          {pending() ? '处理中…' : props.label}
        </Button>
        <Show when={saved() && !props.compact}>
          <span class="muted text-xs" role="status">
            已保存
          </span>
        </Show>
      </div>
    </form>
  )
}

export function ManageForm(
  props: ParentProps<{
    action: 'edit' | 'reset' | 'enable' | 'disable' | 'create' | 'role'
    id?: string
    label: string
    onSaved?: () => void
    secondary?: boolean
    confirm?: string
  }>,
) {
  const { state, save } = useWorkspace()
  return (
    <SubmitForm
      path="/api/manage"
      secondary={props.secondary}
      label={props.label}
      onSave={(fields) => save(fields).then(props.onSaved)}
    >
      <input type="hidden" name="scope" value={state().actor.scope} />
      <input type="hidden" name="action" value={props.action} />
      <input type="hidden" name="id" value={props.id ?? ''} />
      {props.children}
      <Show when={props.confirm}>
        <CheckField label={props.confirm ?? ''} required />
      </Show>
    </SubmitForm>
  )
}

export function CheckField(props: {
  label: string
  name?: string
  value?: string
  checked?: boolean
  required?: boolean
}) {
  return (
    <label class="flex items-center gap-2 text-sm">
      <Checkbox
        name={props.name}
        value={props.value}
        defaultChecked={props.checked}
        required={props.required}
        class="account-checkbox grid size-4 shrink-0 place-items-center rounded border"
      >
        <CheckboxIndicator class="grid place-items-center" aria-hidden="true">
          <span class="i-lucide-check size-3.5" />
        </CheckboxIndicator>
      </Checkbox>
      {props.label}
    </label>
  )
}
