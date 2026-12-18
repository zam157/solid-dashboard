import { PopoverContent as Content } from '@ui-sdk/solid/popover'
import type { ComponentProps } from 'solid-js'
import './popover.css'

export {
  Popover,
  PopoverTrigger,
  PopoverClose,
  PopoverTitle,
  PopoverDescription,
  PopoverArrow,
} from '@ui-sdk/solid/popover'

export function PopoverContent<T = unknown>(
  props: Omit<ComponentProps<typeof Content<T>>, 'class'> & { class?: string },
) {
  return (
    <Content<T>
      align="center"
      sideOffset={4}
      collisionPadding={8}
      {...props}
      class={[
        'popover-content overflow-y-auto rounded-lg border border-border bg-popover p-3 text-sm text-popover-foreground shadow-md',
        props.class,
      ]}
    />
  )
}
