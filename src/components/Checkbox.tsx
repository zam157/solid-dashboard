import { Checkbox, CheckboxIndicator } from '@ui-sdk/solid/checkbox'

export default function CheckboxControl(props: {
  label: string
  checked: boolean | 'indeterminate'
  disabled?: boolean
  change: (checked: boolean) => void
}) {
  return (
    <Checkbox
      aria-label={props.label}
      class="account-checkbox grid size-4 shrink-0 place-items-center rounded border disabled:opacity-50"
      checked={props.checked}
      disabled={props.disabled}
      onCheckedChange={(value) => props.change(value === true)}
    >
      <CheckboxIndicator class="grid place-items-center" aria-hidden="true">
        <span
          class={[
            'size-3.5',
            props.checked === 'indeterminate' ? 'i-lucide-minus' : 'i-lucide-check',
          ]}
        />
      </CheckboxIndicator>
    </Checkbox>
  )
}
