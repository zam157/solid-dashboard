import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import { Sidebar } from './Sidebar'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('exposes desktop collapse and keeps destination names in the icon rail', async () => {
  vi.stubGlobal('matchMedia', () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }))
  const agent = createAgent()
  const { container } = render(() => (
    <Sidebar
      navigationLabel="主导航"
      brand={{ href: '/', label: 'Dashboard', detail: '演示工作区', icon: () => <span /> }}
      account={{
        href: '/#demo-session-heading',
        label: '访客',
        detail: '登录演示',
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
  expect(screen.getByRole('link', { name: '访客' })).toHaveAttribute(
    'href',
    '/#demo-session-heading',
  )

  const expanded = await agent.act({ steps: [{ ref: '展开侧栏', action: 'press' }] })
  expect(expanded.ok, expanded.error?.message).toBe(true)
  await vi.waitFor(() => {
    expect(container.firstElementChild).not.toHaveAttribute('data-sidebar-collapsed')
  })
})
