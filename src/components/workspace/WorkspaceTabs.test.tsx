import { createRouter, memoryHistory, useLocation } from '@solidjs/router'
import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import WorkspaceTabs, { type WorkspaceTab } from './WorkspaceTabs'

afterEach(cleanup)

function setup() {
  const history = memoryHistory('/ada')
  const Router = createRouter({ history, routes: [{ path: '/' }, { path: '/:member' }] })
  const home: WorkspaceTab = {
    path: '/',
    label: '概览',
    icon: 'i-lucide-layout-dashboard',
    render: () => <p>首页内容</p>,
  }
  function Workspace() {
    const location = useLocation()
    function current() {
      const path = location.pathname
      if (path === '/') return home
      const label = path.slice(1)
      return {
        path,
        label,
        icon: 'i-lucide-user-round',
        render: () => <input aria-label={label} />,
      }
    }
    return <WorkspaceTabs home={home} current={current()} />
  }
  render(() => <Router>{() => <Workspace />}</Router>)
  return history
}

it('keeps separate drafts across route changes and drops the closed page', async () => {
  const history = setup()
  const draft = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  draft.value = 'draft'
  expect(screen.queryByText('首页内容')).not.toBeInTheDocument()
  history.set({ value: '/grace' })
  const second = await screen.findByRole('textbox', { name: 'grace' })
  expect(second).toHaveValue('')
  expect(draft).toBeInTheDocument()
  expect(draft).not.toBeVisible()
  history.back()
  expect(await screen.findByRole('textbox', { name: 'ada' })).toBe(draft)
  expect(draft).toHaveValue('draft')
  expect(screen.getAllByRole('tab')).toHaveLength(3)
  screen.getByRole('button', { name: '关闭 grace' }).click()
  await vi.waitFor(() => expect(second).not.toBeInTheDocument())
  expect(history.get()).toBe('/ada')
  screen.getByRole('button', { name: '关闭 ada' }).click()
  expect(await screen.findByText('首页内容')).toBeVisible()
  expect(draft).not.toBeInTheDocument()
  expect(history.get()).toBe('/')
  expect(screen.queryByRole('button', { name: '关闭 概览' })).not.toBeInTheDocument()
})

it('allows selecting the pinned tab through the named workspace control', async () => {
  const agent = createAgent()
  const history = setup()
  await screen.findByRole('tab', { name: 'ada' })
  const result = await agent.act({
    steps: [{ ref: '已打开的页面', action: 'select', args: ['概览'] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => expect(history.get()).toBe('/'))
  expect(screen.getByRole('tab', { name: '概览' })).toHaveAttribute('aria-selected', 'true')
})
