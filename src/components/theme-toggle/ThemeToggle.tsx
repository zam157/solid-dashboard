import { createSignal, For } from 'solid-js'
import { applyTheme, getTheme, type Theme } from '../../lib/theme'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItemIndicator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../dropdown-menu/DropdownMenu'

const themes = {
  light: { label: '亮色', icon: 'i-lucide-sun' },
  dark: { label: '暗色', icon: 'i-lucide-moon' },
  system: { label: '跟随系统', icon: 'i-lucide-monitor' },
}

export default function ThemeToggle() {
  const [theme, setTheme] = createSignal(getTheme)
  function select(value: Theme) {
    applyTheme(value)
    setTheme(value)
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        class="sidebar-action ml-auto inline-flex"
        aria-label="切换主题"
        title={`切换主题，当前为${themes[theme()].label}`}
      >
        <span class={['size-4', themes[theme()].icon]} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-36">
        <DropdownMenuRadioGroup<Theme> aria-label="主题模式" value={theme()} onValueChange={select}>
          <For each={Object.keys(themes) as Theme[]}>
            {(key) => (
              <DropdownMenuRadioItem value={key} closeOnSelect>
                <span class={['muted size-4', themes[key].icon]} aria-hidden="true" />
                {themes[key].label}
                <DropdownMenuItemIndicator
                  class="ml-auto i-lucide-check size-4"
                  aria-hidden="true"
                />
              </DropdownMenuRadioItem>
            )}
          </For>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
