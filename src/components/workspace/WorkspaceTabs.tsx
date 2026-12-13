import { useNavigate } from '@solidjs/router'
import { Button } from '@ui-sdk/solid/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/solid/tabs'
import {
  Errored,
  For,
  Loading,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
  type ParentProps,
} from 'solid-js'

import type { JSX } from '@solidjs/web'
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
            <Button class="button button-secondary mt-4" onClick={reset}>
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

export default function WorkspaceTabs(
  props: ParentProps<{ home: WorkspaceTab; current?: WorkspaceTab }>,
) {
  const navigate = useNavigate()
  let strip: HTMLElement | undefined
  const active = () => props.current?.path

  // A pinned tab can be visible before its page is visited. Only mount visited pages.
  const [opened, setOpened] = createSignal<WorkspaceTab[]>((previous = []) => {
    const tab = props.current
    if (!tab || previous.some((item) => item.path === tab.path)) return previous
    return [...previous, tab]
  })
  const tabs = createMemo(() => [
    props.home,
    ...opened().filter((tab) => tab.path !== props.home.path),
  ])
  createEffect(
    () => active(),
    () => {
      const item = strip?.querySelector('[aria-selected="true"]')?.parentElement
      item?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    },
  )

  function close(path: string) {
    const index = tabs().findIndex((tab) => tab.path === path)
    if (index <= 0) return
    if (path === active()) {
      navigate(tabs()[index - 1].path, { replace: true, scroll: false })
    }
    setOpened((items) => items.filter((item) => item.path !== path))
    onSettled(() =>
      strip?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true }),
    )
  }

  return (
    <main class="workspace min-w-0" data-fallback={!props.current ? '' : undefined}>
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
        <TabsList
          class="workspace-strip flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-card px-2 py-1.5"
          aria-label="已打开的页面"
          ref={(el) => {
            strip = el
          }}
        >
          <For each={tabs()} keyed={(tab) => tab.path}>
            {(tab) => (
              <div class="workspace-item relative flex items-center rounded-md">
                <TabsTab
                  class="workspace-tab flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-3"
                  value={tab().path}
                  title={tab().label}
                  onKeyDown={(event) => {
                    if (event.key === 'Delete' && tab().path !== props.home.path) {
                      event.preventDefault()
                      close(tab().path)
                    }
                  }}
                >
                  <span class={['size-3.5 shrink-0', tab().icon]} aria-hidden="true" />
                  <span class="truncate">{tab().label}</span>
                </TabsTab>
                <Show when={tab().path !== props.home.path}>
                  <Button
                    class="workspace-close mr-1 grid size-6 shrink-0 place-items-center rounded-full bg-clip-content p-0.5"
                    aria-label={`关闭 ${tab().label}`}
                    onClick={() => close(tab().path)}
                  >
                    <span class="i-lucide-x size-3.5" aria-hidden="true" />
                  </Button>
                </Show>
              </div>
            )}
          </For>
        </TabsList>
        <For each={opened()} keyed={(tab) => tab.path}>
          {(tab) => (
            <TabsPanel class="dashboard-main min-w-0 p-4 lg:p-6" value={tab().path} keepMounted>
              <PageContent>{tab().render()}</PageContent>
            </TabsPanel>
          )}
        </For>
      </Tabs>
      <div class="dashboard-main min-w-0 p-4 lg:p-6" hidden={!!props.current}>
        <PageContent>{props.children}</PageContent>
      </div>
    </main>
  )
}
