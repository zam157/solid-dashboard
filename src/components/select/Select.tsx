import * as Primitive from '@ui-sdk/solid/select'
import { For, omit, type ParentProps, type ComponentProps } from 'solid-js'
import './select.css'

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectLabel as SelectFieldLabel,
} from '@ui-sdk/solid/select'

type Styled<P> = ParentProps<Omit<P, 'children' | 'class'> & { class?: string }>

export function SelectTrigger(
  props: Styled<ComponentProps<typeof Primitive.SelectTrigger>> & { size?: 'default' | 'sm' },
) {
  const trigger = omit(props, 'size')
  return (
    <Primitive.SelectTrigger
      {...trigger}
      data-size={props.size ?? 'default'}
      class={[
        'select-trigger inline-flex min-w-0 items-center justify-between gap-2 rounded-md border bg-input/30 px-3 text-start text-sm shadow-xs',
        props.class,
      ]}
    >
      {props.children}
      <span
        class="i-lucide-chevron-down size-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </Primitive.SelectTrigger>
  )
}

export function SelectContent(props: Styled<ComponentProps<typeof Primitive.SelectContent>>) {
  return (
    <Primitive.SelectContent
      align="start"
      sideOffset={4}
      collisionPadding={8}
      {...props}
      alignItemWithTrigger={props.alignItemWithTrigger ?? true}
      class={[
        'select-content flex flex-col overflow-hidden rounded-lg border border-border bg-popover text-sm text-popover-foreground shadow-md',
        props.class,
      ]}
    >
      <Primitive.SelectScrollUpArrow class="absolute top-0 inset-x-0 z-1 flex h-6 items-center justify-center bg-popover">
        <span class="i-lucide-chevron-up size-4" aria-hidden="true" />
      </Primitive.SelectScrollUpArrow>
      <Primitive.SelectList class="min-h-0 scroll-py-6 overflow-y-auto overscroll-contain p-1">
        {props.children}
      </Primitive.SelectList>
      <Primitive.SelectScrollDownArrow class="absolute bottom-0 inset-x-0 z-1 flex h-6 items-center justify-center bg-popover">
        <span class="i-lucide-chevron-down size-4" aria-hidden="true" />
      </Primitive.SelectScrollDownArrow>
    </Primitive.SelectContent>
  )
}

export function SelectLabel(props: Styled<ComponentProps<typeof Primitive.SelectGroupLabel>>) {
  return (
    <Primitive.SelectGroupLabel
      {...props}
      class={['px-2 py-1.5 text-xs font-medium text-muted-foreground', props.class]}
    />
  )
}

export function SelectSeparator(props: Styled<ComponentProps<typeof Primitive.SelectSeparator>>) {
  return <Primitive.SelectSeparator {...props} class={['-mx-1 my-1 h-px bg-border', props.class]} />
}

export function SelectItem<T>(props: Styled<ComponentProps<typeof Primitive.SelectItem<T>>>) {
  return (
    <Primitive.SelectItem
      {...props}
      class={[
        'select-item flex min-h-8 items-center gap-2 rounded-md px-2 py-1.5 select-none',
        props.class,
      ]}
    >
      <Primitive.SelectItemText class="min-w-0 flex-1">{props.children}</Primitive.SelectItemText>
      <Primitive.SelectItemIndicator class="inline-flex shrink-0" aria-hidden="true">
        <span class="i-lucide-check size-4" />
      </Primitive.SelectItemIndicator>
    </Primitive.SelectItem>
  )
}

type Option = { value: string; label: string; disabled?: boolean }

export function SelectOptions(props: {
  items: readonly Option[]
  label?: string
  size?: 'default' | 'sm'
}) {
  return (
    <>
      <SelectTrigger size={props.size} class="w-full" aria-label={props.label}>
        <Primitive.SelectValue />
      </SelectTrigger>
      <SelectContent>
        <For each={props.items} keyed={(item) => item.value}>
          {(item) => (
            <SelectItem value={item().value} disabled={item().disabled}>
              {item().label}
            </SelectItem>
          )}
        </For>
      </SelectContent>
    </>
  )
}
