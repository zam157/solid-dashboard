import { Button, buttonVariants } from '../button/Button'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from '../dialog/Dialog'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/solid/checkbox'
import { Field, FieldLabel, FieldError } from '@ui-sdk/solid/field'
import { Input } from '../input/Input'
import { createSignal, Show, onSettled, useContext, type ParentProps } from 'solid-js'
import { FormChanged, useFormDraft } from '../../lib/drafts'
import { createDiscardDialog } from '../workspace/DiscardDialog'
import { submit, switchSession, useWorkspace } from '../../lib/workspace'
import { schemas, FormError, type FormSchema } from '../../lib/forms'
import { FieldFeedback, useForm } from './useForm'

export function TextField(props: {
  name: string
  label: string
  type?: 'text' | 'email' | 'password'
  autocomplete?: string
  value?: string
  optional?: boolean
  max?: number
}) {
  const feedback = useContext(FieldFeedback)
  const message = () => feedback(props.name)
  return (
    <Field class="grid min-w-0 gap-2" name={props.name} invalid={message() ? true : undefined}>
      <FieldLabel class="field-label">{props.label}</FieldLabel>
      <Input
        type={props.type ?? 'text'}
        defaultValue={props.value}
        required={!props.optional}
        autocomplete={props.autocomplete}
        maxlength={props.max ?? 80}
        minlength={props.type === 'password' && props.name !== 'currentPassword' ? 12 : undefined}
      />
      <Show when={message()}>
        <FieldError match class="field-error" role="alert">
          {message()}
        </FieldError>
      </Show>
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
    schema?: FormSchema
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
  const validation = useForm(() => props.schema)
  const draft = useFormDraft((value) => props.onDirty?.(value))
  let submitting = false
  const [pending, setPending] = createSignal(false)
  const [error, setError] = createSignal('')
  const [saved, setSaved] = createSignal(false)
  const actions = () => (
    <>
      <Button
        type="submit"
        variant={props.secondary ? 'outline' : 'default'}
        class={props.wide ? 'w-full gap-2' : 'gap-2'}
        disabled={pending()}
      >
        {pending() ? '处理中…' : props.label}
      </Button>
      <Show when={saved()}>
        <span class="muted text-xs" role="status">
          已保存
        </span>
      </Show>
    </>
  )
  return (
    <form
      ref={draft.ref}
      class="grid gap-3"
      method="post"
      enctype="multipart/form-data"
      action={props.path}
      novalidate={!!props.schema}
      onInput={(event) => {
        validation.update(event.currentTarget)
        setError('')
        setSaved(false)
        draft.update()
      }}
      onChange={(event) => {
        validation.update(event.currentTarget)
        draft.update()
      }}
      onSubmit={async (event) => {
        event.preventDefault()
        if (submitting) return
        const form = event.currentTarget
        const fields = new FormData(form)
        setError('')
        setSaved(false)
        if (!validation.attempt(form, fields)) return
        if (props.schema && !form.reportValidity()) return
        const submitted = draft.start()
        let savedValues: string | undefined
        submitting = true
        props.onPending?.(true)
        setPending(true)
        try {
          if (!props.onSave) {
            await submit(props.path, fields)
            return switchSession()
          }
          await props.onSave(fields)
          for (const input of form.querySelectorAll<HTMLInputElement>(
            'input[type="password"],input[type="file"]',
          ))
            input.value = ''
          savedValues = submitted
          setSaved(true)
        } catch (error) {
          if (error instanceof FormError) validation.show(form, error.fields)
          else setError(error instanceof Error ? error.message : '操作失败，请重试')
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
        <FieldFeedback value={validation.feedback}>{props.children}</FieldFeedback>
      </FormChanged>
      <Show when={error() || validation.feedback('form')}>
        <p class="field-error" role="alert">
          {error() || validation.feedback('form')}
        </p>
      </Show>
      <Show when={props.dialog} fallback={<div class="flex items-center gap-3">{actions()}</div>}>
        <DialogFooter>
          <DialogClose
            type="button"
            class={buttonVariants({ variant: 'outline' })}
            disabled={pending()}
          >
            取消
          </DialogClose>
          {actions()}
        </DialogFooter>
      </Show>
    </form>
  )
}

type ManageProps = ParentProps<{
  action:
    | import('../../lib/system').SystemAction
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

function manageSchema(action: ManageProps['action'], id?: string) {
  switch (action) {
    case 'role':
      return id ? schemas.updateRole : schemas.role
    case 'dictionary':
    case 'option':
    case 'publish':
    case 'create':
    case 'edit':
    case 'assign':
    case 'profile':
    case 'reset':
      return schemas[action]
  }
}

export function ManageForm(props: ManageProps) {
  const { state, save } = useWorkspace()
  return (
    <SubmitForm
      path="/api/manage"
      schema={manageSchema(props.action, props.id)}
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
        class={buttonVariants({
          variant: props.secondary ? 'outline' : 'default',
          size: 'sm',
          class: 'shrink-0',
        })}
      >
        {props.trigger}
      </DialogTrigger>
      <DialogContent closeDisabled={pending()}>
        <DialogHeader>
          <DialogTitle>{props.title}</DialogTitle>
          <DialogDescription>{props.description}</DialogDescription>
        </DialogHeader>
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
