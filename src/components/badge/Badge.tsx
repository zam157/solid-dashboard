import type { JSX } from '@solidjs/web'
import { omit } from 'solid-js'

const variants = {
  default: 'border-transparent bg-primary text-primary-foreground',
  secondary: 'border-transparent bg-secondary text-secondary-foreground',
  outline: 'border-border text-foreground',
  destructive: 'border-transparent bg-destructive text-destructive-foreground',
}

export function Badge(
  props: JSX.HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants },
) {
  const rest = omit(props, 'variant', 'class')
  return (
    <span
      {...rest}
      data-slot="badge"
      class={[
        'inline-flex w-fit max-w-full items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium',
        variants[props.variant ?? 'default'],
        props.class,
      ]}
    />
  )
}
