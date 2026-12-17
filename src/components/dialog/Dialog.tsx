import * as Primitive from '@ui-sdk/solid/dialog'
import { omit, Show, type ComponentProps, type ParentProps } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { buttonVariants } from '../button/Button'
import './dialog.css'

export {
  Dialog,
  DialogTrigger,
  DialogClose,
  DialogShortcut,
  DialogTitle,
  DialogDescription,
} from '@ui-sdk/solid/dialog'

type LayoutProps = JSX.HTMLAttributes<HTMLDivElement>
export function DialogHeader(props: LayoutProps) {
  return <div {...props} class={['dialog-header mb-4 grid min-w-0 gap-1.5', props.class]} />
}

export function DialogFooter(props: LayoutProps) {
  return (
    <div {...props} class={['mt-4 flex flex-wrap items-center justify-end gap-2', props.class]} />
  )
}

type ContentProps = ParentProps<
  Omit<ComponentProps<typeof Primitive.DialogContent>, 'class' | 'children'> & {
    class?: string
    size?: 'sm' | 'default' | 'lg'
    showCloseButton?: boolean
    closeLabel?: string
    closeDisabled?: boolean
    unstyled?: boolean
  }
>

export function DialogContent(props: ContentProps) {
  const rest = omit(
    props,
    'size',
    'showCloseButton',
    'closeLabel',
    'closeDisabled',
    'unstyled',
    'class',
    'children',
  )
  return (
    <Primitive.DialogContent
      {...rest}
      data-size={props.size ?? 'default'}
      data-has-close={props.showCloseButton === false ? undefined : ''}
      class={['dialog-content shadow-xl', { 'panel p-5': !props.unstyled }, props.class]}
    >
      {props.children}
      <Show when={props.showCloseButton !== false}>
        <Primitive.DialogClose
          type="button"
          aria-label={props.closeLabel ?? '关闭'}
          disabled={props.closeDisabled}
          class={buttonVariants({
            variant: 'ghost',
            size: 'icon',
            class: 'absolute end-3 top-3 text-muted-foreground',
          })}
        >
          <span aria-hidden="true" class="i-lucide-x size-4" />
        </Primitive.DialogClose>
      </Show>
    </Primitive.DialogContent>
  )
}
