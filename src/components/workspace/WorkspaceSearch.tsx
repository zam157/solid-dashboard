import { useNavigate } from '@solidjs/router'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
} from '@ui-sdk/solid/command'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogShortcut,
  DialogTitle,
  DialogTrigger,
} from '../dialog/Dialog'
import { createMemo, createSignal, For } from 'solid-js'
import type { WorkspaceTab } from './WorkspaceTabs'

export default function WorkspaceSearch(props: {
  pages: WorkspaceTab[]
  recent: WorkspaceTab[]
  tabs: WorkspaceTab[]
}) {
  const navigate = useNavigate()
  const [open, setOpen] = createSignal(false)
  const groups = createMemo(() => {
    const seen = new Set<string>()
    function unique(items: WorkspaceTab[]) {
      return items.filter((tab) => {
        if (seen.has(tab.path)) return false
        seen.add(tab.path)
        return true
      })
    }
    return [
      { label: '最近访问', items: unique(props.recent) },
      { label: '页面', items: unique(props.pages) },
      { label: '其他已打开的标签页', items: unique(props.tabs) },
    ].filter((group) => group.items.length)
  })
  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogTrigger
        shortcut="mod+k"
        aria-label="搜索页面"
        class="workspace-search flex h-8 items-center gap-2 rounded-md px-2 text-sm"
      >
        <span class="i-lucide-search size-4" aria-hidden="true" />
        <span class="hidden md:inline">搜索</span>
        <DialogShortcut class="hidden rounded border border-border px-1 text-xs md:inline" />
      </DialogTrigger>
      <DialogContent
        unstyled
        showCloseButton={false}
        class="workspace-palette bg-popover text-popover-foreground"
      >
        <DialogTitle class="sr-only">搜索页面</DialogTitle>
        <Command
          onAction={(path) => {
            setOpen(false)
            navigate(path, { scroll: false })
          }}
        >
          <div class="mx-2 mt-2 flex h-8 items-center gap-2 rounded-lg border border-input bg-accent px-3">
            <span class="i-lucide-search muted size-4" aria-hidden="true" />
            <CommandInput
              class="workspace-query h-full min-w-0 flex-1 bg-transparent text-sm"
              aria-label="搜索页面"
              placeholder="搜索页面或已打开的标签页…"
            />
            <DialogClose aria-label="关闭搜索" class="sidebar-action -mr-2 inline-flex md:hidden">
              <span class="i-lucide-x size-4" aria-hidden="true" />
            </DialogClose>
          </div>
          <CommandEmpty>
            <p class="muted py-6 text-center text-sm">没有匹配的页面</p>
          </CommandEmpty>
          <CommandList class="workspace-results overflow-y-auto px-2 pb-1">
            <For each={groups()}>
              {(group) => (
                <CommandGroup>
                  <CommandGroupLabel class="muted block px-3 pb-1 pt-3 text-xs font-medium">
                    {group.label}
                  </CommandGroupLabel>
                  <For each={group.items}>
                    {(tab) => (
                      <CommandItem
                        value={tab.path}
                        class="workspace-result flex h-8 items-center gap-2 rounded-lg border border-transparent px-3 text-sm font-medium"
                      >
                        <span
                          class="i-lucide-arrow-right muted size-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span class="truncate">{tab.label}</span>
                      </CommandItem>
                    )}
                  </For>
                </CommandGroup>
              )}
            </For>
          </CommandList>
        </Command>
        <footer class="muted flex h-10 items-center gap-2 border-t border-border bg-accent px-4 text-xs">
          <kbd aria-label="Enter" class="grid size-5 place-items-center rounded bg-background">
            <span class="i-lucide-corner-down-left size-3" aria-hidden="true" />
          </kbd>
          前往页面
        </footer>
      </DialogContent>
    </Dialog>
  )
}
