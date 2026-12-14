import { MenuContent, MenuSeparator } from '@ui-sdk/solid/menu'
import type { MenuContentProps } from '@ui-sdk/core/menu'
import type { ParentProps } from 'solid-js'
import './dropdown-menu.css'

export {
  Menu as DropdownMenu,
  MenuTrigger as DropdownMenuTrigger,
  MenuGroup as DropdownMenuGroup,
  MenuGroupLabel as DropdownMenuLabel,
  MenuItem as DropdownMenuItem,
  MenuRadioGroup as DropdownMenuRadioGroup,
  MenuRadioItem as DropdownMenuRadioItem,
  MenuItemIndicator as DropdownMenuItemIndicator,
} from '@ui-sdk/solid/menu'

export function DropdownMenuContent(props: ParentProps<MenuContentProps & { class?: string }>) {
  return (
    <MenuContent
      sideOffset={4}
      collisionPadding={8}
      {...props}
      class={[
        'dropdown-menu rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-md',
        props.class,
      ]}
    />
  )
}

export function DropdownMenuSeparator() {
  return <MenuSeparator class="-mx-1 my-1 h-px bg-border" />
}
