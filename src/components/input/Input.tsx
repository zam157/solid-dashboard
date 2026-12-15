import { Input as Primitive } from '@ui-sdk/solid/input'
import type { ComponentProps } from 'solid-js'

export function Input(props: Omit<ComponentProps<typeof Primitive>, 'class'> & { class?: string }) {
  return <Primitive {...props} class={['field-control', props.class]} />
}
