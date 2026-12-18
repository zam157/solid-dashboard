import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerClose,
  type DrawerProps,
} from '@ui-sdk/solid/drawer'
import { Show, omit, type ComponentProps, type ParentProps } from 'solid-js'
import { buttonVariants } from '../button/Button'
import './sheet.css'

export {
  DrawerTrigger as SheetTrigger,
  DrawerClose as SheetClose,
  DrawerTitle as SheetTitle,
  DrawerDescription as SheetDescription,
} from '@ui-sdk/solid/drawer'

export function Sheet(props: DrawerProps) {
  return <Drawer side="end" modal {...props} />
}

type ContentProps = ParentProps<
  Omit<ComponentProps<typeof DrawerContent>, 'class' | 'children'> & {
    class?: string
    showCloseButton?: boolean
  }
>
export function SheetContent(props: ContentProps) {
  const rest = omit(props, 'showCloseButton', 'class', 'children')
  return (
    <>
      <DrawerBackdrop class="bg-black/55" />
      <DrawerContent
        {...rest}
        class={['sheet-content flex flex-col bg-background text-foreground shadow-xl', props.class]}
      >
        {props.children}
        <Show when={props.showCloseButton !== false}>
          <DrawerClose
            aria-label="关闭"
            class={buttonVariants({
              variant: 'ghost',
              size: 'icon',
              class: 'absolute end-3 top-3',
            })}
          >
            <span aria-hidden="true" class="i-lucide-x size-4" />
          </DrawerClose>
        </Show>
      </DrawerContent>
    </>
  )
}

export function SheetHeader(props: ParentProps) {
  return <div class="grid gap-1.5 p-4 pe-12">{props.children}</div>
}
export function SheetFooter(props: ParentProps) {
  return <div class="mt-auto flex flex-wrap justify-end gap-2 p-4">{props.children}</div>
}
