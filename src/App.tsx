import 'virtual:uno.css'

import { Title } from '@solidjs/meta'
import { useLocation, useRouteMatches } from '@solidjs/router'
import { createMemo } from 'solid-js'
import type { ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'

import WorkspaceTabs from './components/workspace/WorkspaceTabs'
import MemberAvatar from './components/MemberAvatar'
import { Sidebar, type SidebarGroup } from './components/sidebar/Sidebar'
import { getCurrentUser, getUsers } from './lib/users'
import { homeTab, matchWorkspaceTab } from './pages/workspace'
import { paths, Router } from './router'
import './App.css'

function DashboardShell(props: ParentProps) {
  const location = useLocation()
  const users = createMemo(() => getUsers())
  const currentUser = createMemo(() => getCurrentUser())
  const matches = useRouteMatches()
  const current = createMemo(() =>
    matchWorkspaceTab(matches().at(-1), (id) => users().find((user) => user.id === id)?.name),
  )
  const groups: readonly SidebarGroup[] = [
    {
      label: '工作台',
      chevrons: true,
      items: [
        {
          href: paths(),
          label: '概览',
          icon: () => <span class="i-lucide-layout-dashboard size-4" />,
        },
        {
          href: paths.users(),
          label: '成员',
          icon: () => <span class="i-lucide-users-round size-4" />,
        },
      ],
    },
    {
      label: '团队成员',
      get items() {
        return users().map((user) => ({
          href: paths.users(user.id),
          label: user.name,
          icon: () => <MemberAvatar name={user.name} />,
        }))
      },
    },
  ]

  const account = createMemo(() => {
    const user = currentUser()
    const label = user?.name ?? '访客'
    return {
      href: user ? paths.users(user.id) : `${paths()}#demo-session-heading`,
      label,
      detail: user ? '演示账号' : '登录演示',
      accessibleLabel: user ? `查看当前账号 ${label}` : '前往演示登录',
      icon: () => <MemberAvatar name={label} />,
    }
  })

  return (
    <>
      <Title>{env.VITE_APP_NAME}</Title>
      <Sidebar
        navigationLabel="主导航"
        brand={{
          href: paths(),
          label: env.VITE_APP_NAME,
          detail: '演示工作区',
          icon: () => (
            <span class="brand-mark">
              <span class="i-lucide-gallery-vertical-end size-4" />
            </span>
          ),
        }}
        toolbar={
          <>
            <div class="workspace-path muted items-center gap-2 text-sm">
              <a href={paths()} class="hover:text-foreground">
                工作台
              </a>
              <span class="i-lucide-chevron-right size-3.5" aria-hidden="true" />
              <span class="text-foreground">
                {location.pathname === '/'
                  ? '概览'
                  : location.pathname.startsWith('/users')
                    ? '成员'
                    : '未找到页面'}
              </span>
            </div>
            <span class="muted ml-auto inline-flex shrink-0 items-center gap-1.5 text-xs">
              <span class="i-lucide-database size-3.5" aria-hidden="true" />
              演示数据
            </span>
          </>
        }
        groups={groups}
        account={account()}
      >
        <WorkspaceTabs home={homeTab} current={current()}>
          {props.children}
        </WorkspaceTabs>
      </Sidebar>
    </>
  )
}

export default function App() {
  return <Router>{(props) => <DashboardShell>{props.children}</DashboardShell>}</Router>
}
