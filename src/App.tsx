import 'virtual:uno.css'

import { Title } from '@solidjs/meta'
import { useRouteMatches } from '@solidjs/router'
import { createMemo, createSignal, onSettled, Show, type ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'

import { Toaster } from './components/toast/Toast'
import ThemeToggle from './components/theme-toggle/ThemeToggle'
import WorkspaceTabs from './components/workspace/WorkspaceTabs'
import MemberAvatar from './components/member/MemberAvatar'
import { Sidebar, type SidebarLink } from './components/sidebar/Sidebar'
import { can, pagePermission, type Workspace } from './lib/access'
import { getWorkspace } from './lib/users'
import { submit, switchSession, watchSession, WorkspaceContext } from './lib/workspace'
import Login from './pages/Login'
import WorkspaceSearch from './components/workspace/WorkspaceSearch'
import { createTabState } from './components/workspace/tabState'
import { createHistory } from './components/workspace/history'
import { defaultLayout, sections } from './lib/menu'
import { createPages, memberTab } from './pages/workspace'
import { paths, Router } from './router'
import './App.css'

function DashboardShell(props: ParentProps<{ initial: Workspace }>) {
  const [state, setState] = createSignal(() => props.initial)
  const [names, setNames] = createSignal(new Map<string, string>())
  const remember = (id: string, name: string) =>
    setNames((previous) => new Map(previous).set(id, name))
  const actor = () => state().actor
  const matches = useRouteMatches()
  const match = () => matches().at(-1)
  const allowed = createMemo(() => {
    const permission = pagePermission(match()?.route.info?.page)
    return !permission || can(actor(), permission)
  })
  const layout = createMemo(() => state().menu?.layout ?? defaultLayout())
  const catalog = createPages(layout)
  const pages = createMemo(() =>
    catalog.filter(({ page }) => {
      const permission = pagePermission(page)
      return !permission || can(actor(), permission)
    }),
  )
  const memberName = (id: string) =>
    names().get(id) ??
    state().users.find((user) => user.id === id)?.name ??
    (state().initial?.member?.id === id ? state().initial?.member?.name : undefined)
  const member = (id: string) => memberTab(id, memberName)
  const current = createMemo(() => {
    const route = match()
    if (!route || !allowed()) return
    const page = route.route.info?.page
    if (page === 'member' && route.params.id) return member(route.params.id)
    return pages().find((tab) => tab.page === page)
  })
  const navigation = createMemo(() =>
    sections(layout()).flatMap((group) => {
      const entries = group.items
        .filter((item) => item.visible)
        .flatMap((item) => pages().filter((tab) => tab.page === item.page))
      return entries.map((tab, index) => ({ tab, heading: index === 0 ? group.name : undefined }))
    }),
  )
  const items = createMemo<SidebarLink[]>(() =>
    navigation().map(({ tab, heading }) => ({
      heading,
      href: tab.path,
      label: tab.label,
      icon: () => <span class={['size-4', tab.icon]} />,
    })),
  )
  const searchPages = createMemo(() => [
    ...navigation().map((entry) => entry.tab),
    ...pages().filter((tab) => tab.page === 'profile'),
  ])
  const searchable = (entry: { path: string }) =>
    !catalog.some((tab) => tab.path === entry.path) ||
    searchPages().some((tab) => tab.path === entry.path)
  const tabs = createTabState({
    home: catalog.find((tab) => tab.page === 'overview')!,
    get current() {
      return current()
    },
  })
  const recent = createHistory(tabs, actor, pages, (id, name) => {
    remember(id, name)
    return member(id)
  })
  async function logout() {
    await submit('/api/logout', new FormData())
    switchSession()
  }

  async function save(fields: FormData) {
    const next: Workspace = await submit('/api/manage', fields)
    if (next.actor.scope !== actor().scope) return switchSession()
    remember(next.actor.id, next.actor.name)
    setState(next)
  }

  return (
    <WorkspaceContext value={{ state, save, remember }}>
      <Title>{env.VITE_APP_NAME}</Title>
      <Sidebar
        navigationLabel="主导航"
        items={items()}
        brand={{
          href: paths(),
          label: env.VITE_APP_NAME,
          detail: '管理工作区',
          icon: () => (
            <span class="brand-mark">
              <span class="i-lucide-gallery-vertical-end size-4" />
            </span>
          ),
        }}
        account={{
          href: paths.profile(),
          label: actor().name,
          detail: actor().email,
          onLogout: logout,
          icon: () => <MemberAvatar image={actor().image} name={actor().name} />,
        }}
        toolbar={
          <>
            <div class="workspace-path muted min-w-0 items-center gap-2 text-sm">
              <a href={paths()} class="shrink-0 hover:text-foreground">
                工作台
              </a>
              <span class="i-lucide-chevron-right size-3.5 shrink-0" aria-hidden="true" />
              <span class="truncate text-foreground">
                {allowed() ? (current()?.label ?? '未找到页面') : '无权访问'}
              </span>
            </div>
            <div class="ml-auto flex shrink-0 items-center gap-1">
              <WorkspaceSearch
                pages={searchPages()}
                recent={recent().filter(searchable)}
                tabs={tabs.tabs().filter(searchable)}
              />
              <ThemeToggle />
            </div>
          </>
        }
      >
        <WorkspaceTabs state={tabs}>
          <Show
            when={allowed()}
            fallback={
              <section class="panel grid gap-3 p-5">
                <Title>无权访问</Title>
                <h1 class="text-xl font-semibold">无权访问</h1>
                <p class="muted text-sm">当前角色没有此页面的访问权限，请联系管理员。</p>
                <a href={paths()} class="action-link w-fit text-sm">
                  返回概览
                </a>
              </section>
            }
          >
            {props.children}
          </Show>
        </WorkspaceTabs>
      </Sidebar>
      <Toaster />
    </WorkspaceContext>
  )
}

function SessionBoundary(props: ParentProps) {
  const initial = createMemo(() => getWorkspace())
  onSettled(() => watchSession(initial()?.actor.scope ?? null, initial()?.actor.expiresAt))
  return (
    <Show when={initial()} fallback={<Login />}>
      {(snapshot) => <DashboardShell initial={snapshot()}>{props.children}</DashboardShell>}
    </Show>
  )
}

export default function App() {
  return <Router>{(props) => <SessionBoundary>{props.children}</SessionBoundary>}</Router>
}
