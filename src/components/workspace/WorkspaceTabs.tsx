import { Button } from '../button/Button'
import { useNavigate } from '@solidjs/router'
import { Button as PrimitiveButton } from '@ui-sdk/solid/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs'
import {
  Errored,
  For,
  Loading,
  Show,
  createEffect,
  onSettled,
  untrack,
  type ParentProps,
} from 'solid-js'

import type { JSX } from '@solidjs/web'
import { MenuContextTrigger } from '@ui-sdk/solid/menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown-menu/DropdownMenu'
import { PageContext } from '../../lib/drafts'
import { createDiscardDialog } from './DiscardDialog'
import type { TabState, CloseMode } from './tabState'
import { animateChange, bindTabWheel, revealTab } from './tabMotion'
import { createTabReorder } from './reorder'
import './workspace.css'

export interface WorkspaceTab {
  path: string
  label: string
  icon: string
  render: () => JSX.Element
}

function PageContent(props: ParentProps) {
  return (
    <div class="mx-auto max-w-screen-2xl">
      <Errored
        fallback={(error, reset) => (
          <section class="panel p-4" role="alert">
            <h1 class="text-lg font-semibold">页面加载失败</h1>
            <p class="muted mt-2">{import.meta.env.DEV ? String(error) : '请稍后重试。'}</p>
            <Button variant="outline" class="mt-4" onClick={reset}>
              重试
            </Button>
          </section>
        )}
      >
        <Loading fallback={<p role="status">正在加载…</p>}>{props.children}</Loading>
      </Errored>
    </div>
  )
}

export default function WorkspaceTabs(props: ParentProps<{ state: TabState }>) {
  const navigate = useNavigate()
  let strip: HTMLElement | undefined
  onSettled(() => (strip ? bindTabWheel(strip) : undefined))
  const state = untrack(() => props.state)
  const reorder = createTabReorder(state)
  const { active, tabs, forms, pinned, targets } = state
  const { confirm, DiscardDialog } = createDiscardDialog()
  createEffect(
    () => ({ path: active(), count: tabs().length }),
    ({ path, count }, previous) => {
      if (previous && previous.path === path && count <= previous.count) return
      const item = strip?.querySelector('[aria-selected="true"]')?.parentElement
      if (item && previous && path !== previous.path && count > previous.count) revealTab(item)
      item?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    },
  )

  function focusActive() {
    onSettled(() =>
      strip?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true }),
    )
  }
  function disabled(path: string, mode: CloseMode) {
    const items = targets(path, mode)
    return !items.length || items.some((tab) => forms.pending(tab.path))
  }
  async function run(tab: WorkspaceTab, mode: CloseMode | 'refresh') {
    const items = mode === 'refresh' ? [tab] : targets(tab.path, mode)
    if (!items.length || items.some((item) => forms.pending(item.path))) return
    const dirty = items.filter((item) => forms.dirty(item.path))
    if (dirty.length && !(await confirm(dirty.map((item) => item.label).join('、')))) return
    if (items.some((item) => forms.pending(item.path))) return
    if (mode === 'refresh') {
      state.refresh(tab.path)
      return
    }
    if (strip)
      animateChange(
        strip,
        items.map((item) => item.path),
      )
    if (items.some((item) => item.path === active())) {
      const next = mode === 'close' ? tabs()[tabs().indexOf(tab) - 1] : tab
      navigate(next.path, { replace: true, scroll: false })
    }
    state.remove(items)
    focusActive()
  }

  return (
    <main class="workspace min-w-0" data-fallback={!active() ? '' : undefined}>
      <Tabs
        class="workspace-tabs"
        activation="manual"
        value={active() ?? null}
        onValueChange={(value, details) => {
          if (value && value !== active() && details.reason !== 'item-removed') {
            navigate(value, { scroll: false })
          }
        }}
      >
        <div class="workspace-bar relative shrink-0 overflow-hidden border-b border-border bg-card">
          <TabsList
            class="workspace-strip scroll-fade-x relative flex gap-1 overflow-x-auto px-2 py-1.5"
            aria-label="已打开的页面"
            ref={(el) => {
              strip = el
            }}
          >
            <For each={tabs()} keyed={(tab) => tab.path}>
              {(tab) => (
                <DropdownMenu>
                  <MenuContextTrigger
                    data-tab-path={tab().path}
                    onMouseDown={(event) => {
                      // Prevent middle-button autoscroll before auxclick.
                      if (event.button === 1) event.preventDefault()
                    }}
                    onAuxClick={(event) => {
                      if (event.button !== 1) return
                      event.preventDefault()
                      void run(tab(), 'close')
                    }}
                    class="workspace-item relative flex items-center rounded-md"
                  >
                    <TabsTab
                      class="workspace-tab flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-3"
                      value={tab().path}
                      title={
                        tab().path === state.home.path
                          ? tab().label
                          : tab().label + ' · Alt + Shift + ←/→ 移动'
                      }
                      aria-keyshortcuts={
                        tab().path === state.home.path
                          ? undefined
                          : 'Alt+Shift+ArrowLeft Alt+Shift+ArrowRight'
                      }
                      onPointerDown={(event) =>
                        reorder.drag(event, event.currentTarget, tab().path)
                      }
                      onKeyDown={(event) => {
                        reorder.keyboard(event, event.currentTarget, tab().path)
                        if (event.key === 'Delete' && !pinned(tab().path)) {
                          event.preventDefault()
                          void run(tab(), 'close')
                        }
                      }}
                    >
                      <span class={['size-3.5 shrink-0', tab().icon]} aria-hidden="true" />
                      <span class="truncate">{tab().label}</span>
                      <Show when={forms.dirty(tab().path)}>
                        <span
                          class="size-1.5 shrink-0 rounded-full bg-foreground"
                          aria-label="未保存"
                          role="img"
                        />
                      </Show>
                    </TabsTab>
                    <DropdownMenuTrigger
                      class="workspace-more grid size-6 shrink-0 place-items-center rounded-full"
                      aria-label={tab().label + ' 标签页操作'}
                    >
                      <span class="i-lucide-ellipsis size-4" aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <Show when={pinned(tab().path) && tab().path !== state.home.path}>
                      <span
                        class="i-lucide-pin muted mr-2 size-3.5 shrink-0"
                        aria-label="已固定"
                        role="img"
                      />
                    </Show>
                    <Show when={!pinned(tab().path)}>
                      <PrimitiveButton
                        class="workspace-close mr-1 grid size-6 shrink-0 place-items-center rounded-full bg-clip-content p-0.5"
                        disabled={forms.pending(tab().path)}
                        aria-label={`关闭 ${tab().label}`}
                        onClick={() => void run(tab(), 'close')}
                      >
                        <span class="i-lucide-x size-3.5" aria-hidden="true" />
                      </PrimitiveButton>
                    </Show>
                  </MenuContextTrigger>
                  <DropdownMenuContent class="w-42" align="start">
                    <DropdownMenuItem
                      disabled={
                        forms.pending(tab().path) ||
                        !state.cache().some((entry) => entry.tab.path === tab().path)
                      }
                      onSelect={() => {
                        void run(tab(), 'refresh')
                      }}
                    >
                      <span class="i-lucide-refresh-cw muted size-4" aria-hidden="true" />
                      刷新
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={tab().path === state.home.path}
                      onSelect={() => state.togglePin(tab().path)}
                    >
                      <span
                        class={[
                          'muted size-4',
                          pinned(tab().path) ? 'i-lucide-pin-off' : 'i-lucide-pin',
                        ]}
                        aria-hidden="true"
                      />
                      {pinned(tab().path) ? '取消固定' : '固定标签页'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={disabled(tab().path, 'close')}
                      onSelect={() => {
                        void run(tab(), 'close')
                      }}
                    >
                      <span class="i-lucide-x muted size-4" aria-hidden="true" />
                      关闭
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={disabled(tab().path, 'others')}
                      onSelect={() => {
                        void run(tab(), 'others')
                      }}
                    >
                      <span class="i-lucide-copy-x muted size-4" aria-hidden="true" />
                      关闭其他标签页
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={disabled(tab().path, 'right')}
                      onSelect={() => {
                        void run(tab(), 'right')
                      }}
                    >
                      <span class="i-lucide-arrow-right-to-line muted size-4" aria-hidden="true" />
                      关闭右侧标签页
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </For>
          </TabsList>
        </div>
        <span class="sr-only" aria-live="polite">
          {reorder.message()}
        </span>
        <Show when={state.overLimit()}>
          <p role="status" class="muted px-4 py-1 text-xs">
            缓存已满，请保存修改、取消固定或关闭部分标签页。
          </p>
        </Show>
        <For each={state.cache()}>
          {(entry) => (
            <TabsPanel class="dashboard-main min-w-0 p-4 lg:p-6" value={entry.tab.path} keepMounted>
              <PageContext
                value={{
                  fresh: entry.fresh,
                  report: (key, status) => forms.report(entry.tab.path, key, status),
                }}
              >
                <PageContent>{entry.tab.render()}</PageContent>
              </PageContext>
            </TabsPanel>
          )}
        </For>
      </Tabs>
      <DiscardDialog />
      <div class="dashboard-main min-w-0 p-4 lg:p-6" hidden={!!active()}>
        <PageContent>{props.children}</PageContent>
      </div>
    </main>
  )
}
