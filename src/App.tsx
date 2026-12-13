import 'virtual:uno.css'

import { Title } from '@solidjs/meta'
import { useRouteMatches } from '@solidjs/router'
import { createMemo, createSignal, onSettled, Show, type ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'

import ThemeToggle from './components/ThemeToggle'
import WorkspaceTabs from './components/workspace/WorkspaceTabs'
import MemberAvatar from './components/MemberAvatar'
import { Sidebar, type SidebarGroup } from './components/sidebar/Sidebar'
import { can, pagePermission, type Workspace } from './lib/access'
import { getWorkspace } from './lib/users'
import { submit, switchSession, watchSession, WorkspaceContext } from './lib/workspace'
import Login from './pages/Login'
import { homeTab, matchWorkspaceTab } from './pages/workspace'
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
  const current = createMemo(() =>
    allowed()
      ? matchWorkspaceTab(
          match(),
          (id) =>
            names().get(id) ??
            state().users.find((user) => user.id === id)?.name ??
            (state().initial?.member?.id === id ? state().initial?.member?.name : undefined),
        )
      : undefined,
  )
  const groups = createMemo<SidebarGroup[]>(() => {
    const navigation: SidebarGroup = {
      label: '工作台',
      chevrons: true,
      items: [
        {
          href: paths(),
          label: '概览',
          icon: () => <span class="i-lucide-layout-dashboard size-4" />,
        },
        ...(can(actor(), 'users.read')
          ? [
              {
                href: paths.users(),
                label: '成员',
                icon: () => <span class="i-lucide-users-round size-4" />,
              },
            ]
          : []),
        ...(can(actor(), 'roles.read')
          ? [
              {
                href: paths.roles(),
                label: '角色管理',
                icon: () => <span class="i-lucide-shield-check size-4" />,
              },
            ]
          : []),
        ...(can(actor(), 'audit.read')
          ? [
              {
                href: paths.audit(),
                label: '审计日志',
                icon: () => <span class="i-lucide-scroll-text size-4" />,
              },
            ]
          : []),
      ],
    }
    const items = state()
      .users.filter((user) => !user.disabled)
      .slice(0, 5)
      .map((user) => ({
        href: paths.users(user.id),
        label: user.name,
        icon: () => <MemberAvatar name={user.name} />,
      }))
    return items.length ? [navigation, { label: '团队成员', items }] : [navigation]
  })
  async function logout() {
    await submit('/api/logout', new FormData())
    switchSession()
  }

  async function save(fields: FormData) {
    const next: Workspace = await submit('/api/manage', fields)
    if (next.actor.scope !== actor().scope) return switchSession()
    setState(next)
  }

  return (
    <WorkspaceContext value={{ state, save, remember }}>
      <Title>{env.VITE_APP_NAME}</Title>
      <Sidebar
        navigationLabel="主导航"
        groups={groups()}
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
          href: can(actor(), 'users.read') ? paths.users(actor().id) : paths(),
          label: actor().name,
          detail: actor().email,
          onLogout: logout,
          icon: () => <MemberAvatar name={actor().name} />,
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
            <ThemeToggle />
          </>
        }
      >
        <WorkspaceTabs home={homeTab} current={current()}>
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
