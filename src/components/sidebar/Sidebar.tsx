import type { JSX } from '@solidjs/web'
import { Button } from '@ui-sdk/solid/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/solid/drawer'
import { For, Loading, Show, createSignal, createUniqueId, onSettled } from 'solid-js'
import type { ParentProps } from 'solid-js'

import './sidebar.css'

export interface SidebarLink {
  href: NonNullable<JSX.AnchorHTMLAttributes<HTMLAnchorElement>['href']>
  label: string
  icon: () => JSX.Element
}

interface SidebarIdentityLink extends SidebarLink {
  detail: string
  accessibleLabel?: string
}

export interface SidebarGroup {
  label: string
  items: readonly SidebarLink[]
  chevrons?: boolean
}

interface SidebarProps {
  brand: SidebarIdentityLink
  account: SidebarIdentityLink
  groups: readonly SidebarGroup[]
  navigationLabel: string
  toolbar?: JSX.Element
}

type NavigateHandler = JSX.EventHandler<HTMLAnchorElement, MouseEvent>

function SidebarIdentity(props: {
  link: SidebarIdentityLink
  account?: boolean
  onNavigate?: NavigateHandler
}) {
  return (
    <a
      class={[
        'sidebar-identity flex min-w-0 items-center gap-2',
        { 'sidebar-account': props.account },
      ]}
      href={props.link.href}
      title={props.link.label}
      aria-label={props.link.accessibleLabel ?? props.link.label}
      onClick={(event) => props.onNavigate?.(event)}
    >
      <span class="sidebar-identity-icon" aria-hidden="true">
        {props.link.icon()}
      </span>
      <span class="sidebar-label min-w-0">
        <span class="block truncate font-semibold">{props.link.label}</span>
        <span class="sidebar-identity-detail block truncate">{props.link.detail}</span>
      </span>
      <Show when={props.account}>
        <span
          class="sidebar-identity-chevron i-lucide-chevron-right size-3.5 shrink-0"
          aria-hidden="true"
        />
      </Show>
    </a>
  )
}

function SidebarNavigation(props: {
  id?: string
  label: string
  groups: readonly SidebarGroup[]
  onNavigate?: NavigateHandler
}) {
  return (
    <nav
      id={props.id}
      class="sidebar-navigation flex flex-col gap-4 pb-2 pt-4"
      aria-label={props.label}
    >
      <For each={props.groups} keyed={(group) => group.label}>
        {(group) => (
          <section class="sidebar-group" aria-label={group().label}>
            <h2 class="sidebar-group-label flex h-8 items-center px-2 text-xs font-medium">
              {group().label}
            </h2>
            <Loading>
              <ul class="sidebar-links flex flex-col gap-1">
                <For each={group().items} keyed={(item) => String(item.href)}>
                  {(item) => (
                    <li class="min-w-0">
                      <a
                        class="sidebar-link flex min-w-0 items-center gap-2"
                        href={item().href}
                        title={item().label}
                        aria-label={item().label}
                        onClick={(event) => props.onNavigate?.(event)}
                      >
                        <span class="sidebar-link-icon" aria-hidden="true">
                          {item().icon()}
                        </span>
                        <span class="sidebar-label flex-1 truncate">{item().label}</span>
                        <Show when={group().chevrons}>
                          <span
                            class="sidebar-link-chevron i-lucide-chevron-right size-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        </Show>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </Loading>
          </section>
        )}
      </For>
    </nav>
  )
}

export function Sidebar(props: ParentProps<SidebarProps>) {
  const navigationId = createUniqueId()
  const [ready, setReady] = createSignal(false)
  const [collapsed, setCollapsed] = createSignal(false)
  const [mobileOpen, setMobileOpen] = createSignal(false)
  const collapseLabel = () => (collapsed() ? '展开侧栏' : '收起侧栏')

  onSettled(() => {
    setReady(true)
    const desktop = window.matchMedia('(min-width: 48rem)')
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false)
    }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  })

  const closeOnNavigate: NavigateHandler = (event) => {
    if (
      !event.defaultPrevented &&
      event.button === 0 &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey
    ) {
      setMobileOpen(false)
    }
  }

  return (
    <div
      class="sidebar-layout"
      data-sidebar-ready={ready() ? '' : undefined}
      data-sidebar-collapsed={collapsed() ? '' : undefined}
    >
      <aside class="sidebar-desktop flex flex-col px-2 py-2">
        <SidebarIdentity link={props.brand} />
        <div class="sidebar-scroll flex-1">
          <SidebarNavigation
            id={navigationId}
            label={props.navigationLabel}
            groups={props.groups}
          />
        </div>
        <footer class="sidebar-footer">
          <Loading>
            <SidebarIdentity link={props.account} account />
          </Loading>
        </footer>
      </aside>

      <div class="sidebar-inset min-w-0">
        <header class="sidebar-toolbar items-center px-3">
          <Button
            class="sidebar-action sidebar-collapse"
            aria-controls={navigationId}
            aria-expanded={collapsed() ? 'false' : 'true'}
            aria-label={collapseLabel()}
            title={collapseLabel()}
            onClick={() => {
              setCollapsed((current) => !current)
            }}
          >
            <span class="i-lucide-panel-left size-4" aria-hidden="true" />
          </Button>
          <div class="sidebar-mobile min-w-0 items-center gap-2">
            <Drawer side="start" modal open={mobileOpen()} onOpenChange={setMobileOpen}>
              <DrawerTrigger class="sidebar-action" aria-label={`打开${props.navigationLabel}`}>
                <span class="i-lucide-panel-left size-4" aria-hidden="true" />
              </DrawerTrigger>
              <DrawerBackdrop class="bg-black/55" />
              <DrawerContent class="sidebar-drawer flex flex-col p-2">
                <div class="flex items-center justify-between gap-2">
                  <SidebarIdentity link={props.brand} onNavigate={closeOnNavigate} />
                  <DrawerTitle class="sr-only">{props.navigationLabel}</DrawerTitle>
                  <DrawerClose class="sidebar-action" aria-label={`关闭${props.navigationLabel}`}>
                    <span class="i-lucide-x size-4" aria-hidden="true" />
                  </DrawerClose>
                </div>
                <div class="sidebar-scroll flex-1">
                  <SidebarNavigation
                    label={props.navigationLabel}
                    groups={props.groups}
                    onNavigate={closeOnNavigate}
                  />
                </div>
                <footer class="sidebar-footer">
                  <Loading>
                    <SidebarIdentity link={props.account} account onNavigate={closeOnNavigate} />
                  </Loading>
                </footer>
              </DrawerContent>
            </Drawer>
            <span class="truncate text-sm font-semibold">{props.brand.label}</span>
          </div>
          {props.toolbar}
        </header>
        {props.children}
      </div>
    </div>
  )
}
