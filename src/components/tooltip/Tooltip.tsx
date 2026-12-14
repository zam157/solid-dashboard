import {
  Tooltip as TooltipRoot,
  TooltipArrow,
  TooltipContent as Content,
  type TooltipProps,
  type TooltipContentProps,
} from '@ui-sdk/solid/tooltip'
import type { ParentProps } from 'solid-js'
import './tooltip.css'

export { TooltipTrigger } from '@ui-sdk/solid/tooltip'

export function Tooltip(props: TooltipProps) {
  return <TooltipRoot delay={200} {...props} />
}

export function TooltipContent(props: ParentProps<TooltipContentProps & { class?: string }>) {
  return (
    <Content
      sideOffset={8}
      collisionPadding={8}
      {...props}
      class={[
        'tooltip rounded-md bg-foreground px-3 py-1.5 text-xs text-background shadow-sm',
        props.class,
      ]}
    >
      {props.children}
      <TooltipArrow class="tooltip-arrow size-2 rotate-45 rounded-0.5 bg-foreground" />
    </Content>
  )
}
