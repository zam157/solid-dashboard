import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import { builtins, type Workspace } from '../../lib/access'
import { WorkspaceContext } from '../../lib/workspace'
import { Can } from './Can'
import PermissionTree from './PermissionTree'

afterEach(cleanup)
const state = (admin = false): Workspace => ({
  actor: {
    id: '1',
    name: 'A',
    email: 'a@test.com',
    role: builtins[admin ? 0 : 1],
    scope: 'test',
    expiresAt: Date.now() + 1000,
  },
  users: [],
  roles: [],
  total: 0,
  completed: 0,
})

it('enforces single, any and all rules on controls', () => {
  render(() => (
    <WorkspaceContext value={{ state: () => state(), remember: vi.fn(), save: vi.fn() }}>
      <Can permission="users.create">
        <button>新增成员</button>
      </Can>
      <Can any={['users.read', 'users.edit']}>
        <button>查看</button>
      </Can>
      <Can all={['users.read', 'users.edit']} fallback={<span>只读</span>}>
        <button>编辑</button>
      </Can>
    </WorkspaceContext>
  ))
  expect(screen.getByRole('button')).toHaveTextContent('查看')
  expect(screen.getByText('只读')).toBeVisible()
})

it('adds read permission for actions and clears dependent grants when read is removed', async () => {
  const agent = createAgent()
  render(() => (
    <WorkspaceContext value={{ state: () => state(true), remember: vi.fn(), save: vi.fn() }}>
      <PermissionTree initial={[]} />
    </WorkspaceContext>
  ))
  const setChecked = async (ref: string, checked: boolean) => {
    const result = await agent.act({ steps: [{ ref, action: 'setChecked', args: [checked] }] })
    expect(result.ok, result.error?.message).toBe(true)
  }
  await setChecked('编辑成员资料', true)
  expect(screen.getByRole('checkbox', { name: '成员管理全选' })).toBePartiallyChecked()
  expect(screen.getByRole('checkbox', { name: '查看成员' })).toBeChecked()
  await setChecked('查看成员', false)
  expect(screen.getByRole('checkbox', { name: '编辑成员资料' })).not.toBeChecked()
})
