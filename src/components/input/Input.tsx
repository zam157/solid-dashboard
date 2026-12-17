import { Input as Primitive } from '@ui-sdk/solid/input'
import type { ComponentProps } from 'solid-js'

export function Input(props: Omit<ComponentProps<typeof Primitive>, 'class'> & { class?: string }) {
  return <Primitive {...props} class={['field-control', props.class]} />
}

export function SearchInput(props: Omit<ComponentProps<typeof Input>, 'type'>) {
  return (
    <div class="relative flex w-full min-w-0 max-w-xs items-center">
      <span
        aria-hidden="true"
        class="muted i-lucide-search pointer-events-none absolute start-3 size-4"
      />
      <Input {...props} type="search" />
    </div>
  )
}
