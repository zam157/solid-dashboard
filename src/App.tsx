import 'virtual:uno.css'

import { Title } from '@solidjs/meta'
import { useLocation } from '@solidjs/router'
import { Button } from '@ui-sdk/solid/button'
import { Errored, Loading, createEffect, createMemo } from 'solid-js'
import type { ParentProps } from 'solid-js'
import { env } from 'virtual:solid-env/client'

import MemberAvatar from './components/MemberAvatar'
import { Sidebar, type SidebarGroup } from './components/sidebar/Sidebar'
import { getCurrentUser, getUsers } from './lib/users'
import { paths, Router } from './router'
import './App.css'

function DashboardShell(props: ParentProps) {
  const location = useLocation()
  let main: HTMLElement | undefined
  const users = createMemo(() => getUsers())
  const currentUser = createMemo(() => getCurrentUser())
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

  createEffect(
    () => ({ pathname: location.pathname, hash: location.hash }),
    ({ hash }) => {
      if (main && !hash) main.scrollTop = 0
    },
  )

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
        <main ref={main} class="dashboard-main min-w-0 px-4 pb-8 pt-5 sm:px-6 lg:px-8 lg:pt-7">
          <div class="mx-auto max-w-6xl">
            <Errored
              fallback={(error, reset) => (
                <section class="panel p-5" role="alert">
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
        </main>
      </Sidebar>
    </>
  )
}

export default function App() {
  return <Router>{(props) => <DashboardShell>{props.children}</DashboardShell>}</Router>
}
