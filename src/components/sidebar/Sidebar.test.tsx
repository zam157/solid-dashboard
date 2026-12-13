import { cleanup, fireEvent, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import { stubPopover } from '../test-popover'
import { Sidebar } from './Sidebar'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function setup() {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }))
  const agent = createAgent()
  const onLogout = vi.fn().mockResolvedValue(undefined)
  const { container } = render(() => (
    <Sidebar
      navigationLabel="主导航"
      brand={{ href: '/', label: 'Dashboard', detail: '管理工作区', icon: () => <span /> }}
      account={{
        href: '/users/1',
        label: '张三',
        detail: 'user@example.com',
        onLogout,
        icon: () => <span />,
      }}
      groups={[
        {
          label: '工作台',
          items: [{ href: '/members', label: '成员', icon: () => <span /> }],
        },
      ]}
    >
      <main>内容</main>
    </Sidebar>
  ))

  return { agent, container, onLogout }
}

it('exposes desktop collapse and keeps destination names in the icon rail', async () => {
  const { agent, container } = setup()
  const collapse = await screen.findByRole('button', { name: '收起侧栏' })
  const collapseControl = agent.snapshot().find((entry) => entry.label === '收起侧栏')
  expect(collapseControl?.actions).toContain('press')
  expect(collapse).toHaveAttribute('aria-expanded', 'true')

  const result = await agent.act({ steps: [{ ref: '收起侧栏', action: 'press' }] })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => {
    expect(container.firstElementChild).toHaveAttribute('data-sidebar-collapsed')
    expect(screen.getByRole('button', { name: '展开侧栏' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
  })
  expect(screen.getByRole('link', { name: '成员' })).toHaveAttribute('href', '/members')
  expect(screen.getByRole('button', { name: '账号菜单，张三' })).toHaveAttribute(
    'aria-haspopup',
    'menu',
  )

  const expanded = await agent.act({ steps: [{ ref: '展开侧栏', action: 'press' }] })
  expect(expanded.ok, expanded.error?.message).toBe(true)
  await vi.waitFor(() => {
    expect(container.firstElementChild).not.toHaveAttribute('data-sidebar-collapsed')
  })
})

it('shows link titles only in the collapsed rail', async () => {
  stubPopover()
  setup()
  const member = await screen.findByRole('link', { name: '成员' })
  expect(member).not.toHaveAttribute('title')
  fireEvent.keyDown(document, { key: 'Tab' })
  member.focus()
  expect(screen.queryByRole('tooltip')).toBeNull()
  member.blur()
  screen.getByRole('button', { name: '收起侧栏' }).click()
  await screen.findByRole('button', { name: '展开侧栏' })
  fireEvent.keyDown(document, { key: 'Tab' })
  member.focus()
  expect(await screen.findByRole('tooltip')).toHaveTextContent('成员')
})

it('moves the account destination and sign out into the account menu', async () => {
  stubPopover()
  const { onLogout } = setup()
  const account = await screen.findByRole('button', { name: '账号菜单，张三' })
  expect(screen.queryByText('退出登录')).not.toBeInTheDocument()
  account.click()
  const profile = await screen.findByRole('menuitem', { name: '我的账号' })
  expect(profile).toHaveAttribute('href', '/users/1')
  expect(screen.getByRole('menu')).toHaveTextContent('user@example.com')
  screen.getByRole('menuitem', { name: '退出登录' }).click()
  await vi.waitFor(() => expect(onLogout).toHaveBeenCalledTimes(1))
})
