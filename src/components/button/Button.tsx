import { Button as Primitive } from '@ui-sdk/solid/button'
import { omit, type ComponentProps } from 'solid-js'

const variants = {
  default: 'button-primary',
  outline: 'button-secondary',
  secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
  ghost: 'hover:bg-accent hover:text-accent-foreground',
  destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
}
type Style = { variant?: keyof typeof variants; size?: 'default' | 'sm' | 'icon'; class?: string }

export function buttonVariants(options: Style = {}) {
  return [
    'button',
    variants[options.variant ?? 'default'],
    options.size === 'sm' && 'button-sm',
    options.size === 'icon' && 'button-icon',
    options.class,
  ]
    .filter(Boolean)
    .join(' ')
}

export function Button(props: Omit<ComponentProps<typeof Primitive>, 'class'> & Style) {
  const rest = omit(props, 'variant', 'size', 'class')
  return <Primitive {...rest} class={buttonVariants(props)} />
}
