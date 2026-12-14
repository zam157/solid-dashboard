import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkspaceContext } from '../../lib/workspace'
import { builtins, type Workspace } from '../../lib/access'
import DataTable from './DataTable'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('retries a failed read, sorts by a named header and renders empty results', async () => {
  const state = (): Workspace => ({
    actor: {
      id: '1',
      name: 'Admin',
      email: 'admin@example.com',
      role: builtins[0],
      scope: 'test',
      expiresAt: Date.now() + 1000,
    },
    users: [],
    roles: [],
    total: 0,
    completed: 0,
  })
  const fetchPage = vi
    .fn()
    .mockResolvedValueOnce(Response.json(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ rows: builtins, page: 1, total: 2, size: 10 }))
    .mockResolvedValueOnce(Response.json({ rows: [], page: 1, total: 0, size: 10 }))
  vi.stubGlobal('fetch', fetchPage)
  const agent = createAgent()
  render(() => (
    <WorkspaceContext value={{ state, remember: vi.fn(), save: vi.fn() }}>
      <DataTable
        table="roles"
        label="角色"
        placeholder="搜索"
        filters={{ all: '全部', custom: '自定义' }}
        columns={[{ label: '角色名称', sort: 'name', cell: (role) => role.name }]}
      />
    </WorkspaceContext>
  ))
  expect(await screen.findByRole('alert')).toHaveTextContent('加载失败')
  const retry = await agent.act({ steps: [{ ref: '重试', action: 'press' }] })
  expect(retry.ok, retry.error?.message).toBe(true)
  expect(await screen.findByText('只读成员')).toBeVisible()
  screen.getByRole('button', { name: '角色名称' }).click()
  expect(await screen.findByText('没有符合条件的记录')).toBeVisible()
  expect(fetchPage.mock.calls[2][0]).toContain('sort=name&direction=asc')
  expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'ascending')
})
