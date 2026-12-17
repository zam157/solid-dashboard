import * as Primitive from '@ui-sdk/solid/alert-dialog'
import { omit, type ComponentProps } from 'solid-js'
import { buttonVariants } from '../button/Button'
import '../dialog/dialog.css'

export {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogClose,
  AlertDialogTitle,
  AlertDialogDescription,
  createConfirm,
} from '@ui-sdk/solid/alert-dialog'
export {
  DialogHeader as AlertDialogHeader,
  DialogFooter as AlertDialogFooter,
} from '../dialog/Dialog'

export function AlertDialogContent<T = unknown>(
  props: Omit<ComponentProps<typeof Primitive.AlertDialogContent<T>>, 'class'> & {
    size?: 'sm' | 'default'
    class?: string
  },
) {
  const rest = omit(props, 'size', 'class')
  return (
    <Primitive.AlertDialogContent<T>
      {...rest}
      data-size={props.size ?? 'default'}
      class={['dialog-content panel p-5 shadow-xl', props.class]}
    />
  )
}

type CloseProps = Omit<ComponentProps<typeof Primitive.AlertDialogClose>, 'class' | 'value'> & {
  class?: string
}

export function AlertDialogCancel(props: CloseProps) {
  return (
    <Primitive.AlertDialogClose
      {...props}
      class={buttonVariants({ variant: 'outline', class: props.class })}
    />
  )
}
export function AlertDialogAction(props: CloseProps & { variant?: 'default' | 'destructive' }) {
  const rest = omit(props, 'variant', 'class')
  return (
    <Primitive.AlertDialogClose
      {...rest}
      value="confirm"
      class={buttonVariants({ variant: props.variant, class: props.class })}
    />
  )
}
