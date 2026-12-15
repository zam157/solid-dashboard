import { cleanup, render, screen } from '@solidjs/testing-library'
import { afterEach, it, expect, vi } from 'vitest'
import { builtins, type Workspace } from '../lib/access'
import { WorkspaceContext } from '../lib/workspace'
import Overview from './Overview'

vi.mock('../router', () => ({
  paths: { users: () => '/users', profile: () => '/profile', audit: () => '/audit' },
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function overview(admin: boolean) {
  const state = (): Workspace => ({
    actor: {
      id: 'u',
      name: 'A',
      email: 'a@example.com',
      role: builtins[admin ? 0 : 1],
      scope: 'test',
      expiresAt: Date.now() + 5000,
    },
    users: [],
    roles: [],
    total: 0,
    completed: 0,
  })
  render(() => (
    <WorkspaceContext value={{ state, remember: vi.fn(), save: vi.fn() }}>
      <Overview />
    </WorkspaceContext>
  ))
}

it('never requests activity or renders the export for readers', async () => {
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  overview(false)
  expect(await screen.findByText('简介完成率')).toBeVisible()
  expect(fetch).not.toHaveBeenCalled()
  expect(screen.queryByText('导出')).toBeNull()
  expect(screen.queryByText('近期活动')).toBeNull()
})

it('keeps member stats visible during errors and exports only after successful retry', async () => {
  const totals = { logins: 0, accounts: 0 }
  const rows = Array.from({ length: 30 }, (_, i) => ({
    ...totals,
    date: '2026-11-' + String(i + 1).padStart(2, '0'),
    events: 0,
  }))
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(Response.json(null, { status: 500 }))
    .mockResolvedValueOnce(
      Response.json({
        current: totals,
        previous: totals,
        days: 30,
        asOf: Date.now(),
        rows,
        recent: [],
      }),
    )
  vi.stubGlobal('fetch', fetch)
  overview(true)
  expect(await screen.findByRole('alert')).toHaveTextContent('活动统计加载失败')
  expect(screen.getByText('团队成员')).toBeVisible()
  expect(screen.queryByRole('region', { name: '团队成员' })).toBeNull()
  expect(screen.queryByText('当前账号')).toBeNull()
  expect(screen.queryByRole('link', { name: '导出活动统计 CSV' })).toBeNull()
  screen.getByRole('button', { name: '重试' }).click()
  expect(await screen.findByText('此期间暂无审计记录')).toBeVisible()
  expect(screen.getAllByText('与上期持平')).toHaveLength(2)
  expect(screen.getByRole('link', { name: '导出活动统计 CSV' })).toHaveAttribute(
    'download',
    '活动统计-30天.csv',
  )
})
