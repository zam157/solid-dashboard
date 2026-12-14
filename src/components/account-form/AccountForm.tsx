import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from '@ui-sdk/solid/dialog'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/solid/checkbox'
import { Button } from '@ui-sdk/solid/button'
import { Field, FieldLabel } from '@ui-sdk/solid/field'
import { Input } from '@ui-sdk/solid/input'
import { createSignal, Show, onSettled, useContext, type ParentProps } from 'solid-js'
import { FormChanged, useFormDraft } from '../../lib/drafts'
import { createDiscardDialog } from '../workspace/DiscardDialog'
import { submit, switchSession, useWorkspace } from '../../lib/workspace'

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
    onPending?: (value: boolean) => void
    onDirty?: (value: boolean) => void
    dialog?: boolean
  }>,
) {
  const draft = useFormDraft((value) => props.onDirty?.(value))
  let submitting = false
  const [pending, setPending] = createSignal(false)
  const [error, setError] = createSignal('')
  const [saved, setSaved] = createSignal(false)
  return (
    <form
      ref={draft.ref}
      class="grid gap-3"
      method="post"
      action={props.path}
      onInput={() => {
        setSaved(false)
        draft.update()
      }}
      onChange={draft.update}
      onSubmit={async (event) => {
        event.preventDefault()
        if (submitting) return
        const submitted = draft.start()
        let savedValues: string | undefined
        submitting = true
        props.onPending?.(true)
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
          savedValues = submitted
          setSaved(true)
        } catch (error) {
          setError(error instanceof Error ? error.message : '操作失败，请重试')
        } finally {
          draft.finish(savedValues)
          submitting = false
          props.onPending?.(false)
          setPending(false)
        }
      }}
    >
      <FormChanged
        value={() =>
          onSettled(() => {
            setSaved(false)
            draft.update()
          })
        }
      >
        {props.children}
      </FormChanged>
      <Show when={error()}>
        <p class="field-error" role="alert">
          {error()}
        </p>
      </Show>
      <div class={['flex items-center gap-3', { 'justify-end mt-2': props.dialog }]}>
        <Show when={props.dialog}>
          <DialogClose type="button" class="button button-secondary" disabled={pending()}>
            取消
          </DialogClose>
        </Show>
        <Button
          type="submit"
          class={[
            'button gap-2',
            props.secondary ? 'button-secondary' : 'button-primary',
            { 'w-full': props.wide },
          ]}
          disabled={pending()}
        >
          {pending() ? '处理中…' : props.label}
        </Button>
        <Show when={saved()}>
          <span class="muted text-xs" role="status">
            已保存
          </span>
        </Show>
      </div>
    </form>
  )
}

type ManageProps = ParentProps<{
  action:
    | 'assign'
    | 'edit'
    | 'reset'
    | 'enable'
    | 'disable'
    | 'create'
    | 'role'
    | 'profile'
    | 'revoke'
    | 'bulkEnable'
    | 'bulkDisable'
  id?: string
  label: string
  onSaved?: () => void
  secondary?: boolean
  confirm?: string
  onPending?: (value: boolean) => void
  onDirty?: (value: boolean) => void
}>

export function ManageForm(props: ManageProps) {
  const { state, save } = useWorkspace()
  return (
    <SubmitForm
      path="/api/manage"
      secondary={props.secondary}
      dialog={!!props.onPending}
      onPending={props.onPending}
      onDirty={props.onDirty}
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
  const changed = useContext(FormChanged)
  return (
    <label class="flex items-center gap-2 text-sm">
      <Checkbox
        name={props.name}
        value={props.value}
        defaultChecked={props.checked}
        onCheckedChange={changed}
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

export function ManageDialog(
  props: ManageProps & { trigger: string; title: string; description: string },
) {
  const [open, setOpen] = createSignal(false)
  const [pending, setPending] = createSignal(false)
  const [saved, setSaved] = createSignal(false)
  const { confirm, DiscardDialog } = createDiscardDialog()
  let dirty = false
  function done() {
    dirty = false
    setOpen(false)
    setSaved(true)
    props.onSaved?.()
  }
  return (
    <Dialog
      open={open()}
      onOpenChange={(next, details) => {
        if (pending()) return details.cancel()
        if (!next && dirty) {
          details.cancel()
          void confirm(props.title).then((accepted) => {
            if (accepted) {
              dirty = false
              setOpen(false)
            }
          })
          return
        }
        setSaved(false)
        setOpen(next)
      }}
    >
      <Show when={saved()}>
        <span role="status" class="muted text-xs">
          已保存
        </span>
      </Show>
      <DialogTrigger
        class={[
          'button button-sm shrink-0',
          props.secondary ? 'button-secondary' : 'button-primary',
        ]}
      >
        {props.trigger}
      </DialogTrigger>
      <DialogContent class="form-dialog panel p-5 shadow-xl">
        <DialogTitle class="text-lg font-semibold">{props.title}</DialogTitle>
        <DialogDescription class="muted mt-1 mb-4 text-sm">{props.description}</DialogDescription>
        <ManageForm
          action={props.action}
          id={props.id}
          label={props.label}
          confirm={props.confirm}
          onPending={setPending}
          onDirty={(value) => {
            dirty = value
          }}
          onSaved={done}
        >
          {props.children}
        </ManageForm>
        <DiscardDialog />
      </DialogContent>
    </Dialog>
  )
}
