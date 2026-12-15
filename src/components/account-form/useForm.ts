import { createContext, createSignal, onSettled } from 'solid-js'
import { FormError, parseForm, type FieldErrors, type FormSchema } from '../../lib/forms'

export const FieldFeedback = createContext<(key: string) => string | undefined>(() => undefined)

export function useForm(schema: () => FormSchema | undefined) {
  const [errors, setErrors] = createSignal<FieldErrors>({})
  let submitted = false

  function validate(fields: FormData) {
    const rule = schema()
    if (!rule) return {}
    try {
      parseForm(rule, fields)
      return {}
    } catch (error) {
      if (error instanceof FormError) return error.fields
      throw error
    }
  }
  function show(form: HTMLFormElement, fields: FieldErrors) {
    submitted = true
    setErrors(fields)
    onSettled(() => {
      form
        .querySelector<HTMLElement>(
          '[aria-invalid="true"]:is(input,textarea,select,button,[tabindex])',
        )
        ?.focus()
    })
  }
  function attempt(form: HTMLFormElement, fields: FormData) {
    const issues = validate(fields)
    if (Object.keys(issues).length) {
      show(form, issues)
      return false
    }
    setErrors({})
    submitted = false
    return true
  }
  function update(form: HTMLFormElement) {
    if (submitted) setErrors(validate(new FormData(form)))
  }
  return { attempt, update, show, feedback: (key: string) => errors()[key] }
}
