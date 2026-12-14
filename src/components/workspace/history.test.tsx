import { cleanup, render, screen } from '@solidjs/testing-library'
import { afterEach, expect, it, vi } from 'vitest'
import { builtins } from '../../lib/access'
import { createHistory } from './history'
import { createTabState } from './tabState'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})

function setup(id: string) {
  const actor = {
    id,
    scope: 'session',
    role: builtins[1],
    email: 'private@example.org',
    name: 'Private',
    expiresAt: 0,
  }
  const page = (path: string, label: string) => ({ path, label, icon: '', render: () => null })
  const home = page('/', '概览')
  const current = page('/users', '成员')
  function View() {
    const tabs = createTabState({ home, current })
    const recent = createHistory(
      tabs,
      () => actor,
      () => [home, current],
      (id, name) => page('/users/' + id, name),
    )
    return (
      <>
        <p>
          {tabs
            .tabs()
            .map((tab) => tab.label + (tabs.pinned(tab.path) ? '*' : ''))
            .join(',')}
        </p>
        <p>
          {recent()
            .map((tab) => tab.label)
            .join('/')}
        </p>
      </>
    )
  }
  render(() => <View />)
}
const key = 'dashboard:workspace:v1:'
it('only restores authorized paths, verifies details and keeps the direct URL first in recents', async () => {
  const fetchNames = vi.fn(async () => Response.json([{ id: 'abc', name: 'Private' }]))
  vi.stubGlobal('fetch', fetchNames)
  localStorage.setItem(
    key + 'a',
    JSON.stringify({
      tabs: [
        '/audit',
        '/users/abc',
        '/users/abc',
        '/users/missing',
        '/users?secret=1',
        '/roles',
        'https://example.org',
      ],
      recent: ['/audit', '/users/abc', '/users/missing', '/'],
      fixed: ['/users/abc', '/audit'],
    }),
  )
  setup('a')
  await screen.findByText('概览*,Private*,成员')
  await screen.findByText('成员/Private/概览')
  expect(fetchNames).toHaveBeenCalledTimes(1)
  await vi.waitFor(() =>
    expect(JSON.parse(localStorage.getItem(key + 'a')!)).toEqual({
      tabs: ['/', '/users/abc', '/users'],
      fixed: ['/', '/users/abc'],
      recent: ['/users', '/users/abc', '/'],
    }),
  )
})
it('isolates accounts and tolerates corrupted storage', async () => {
  localStorage.setItem(key + 'a', '{"tabs":["/users/abc"]}')
  localStorage.setItem(key + 'b', 'invalid')
  setup('b')
  await screen.findByText('概览*,成员')
  await vi.waitFor(() => expect(localStorage.getItem(key + 'b')).toContain('"/users"'))
  expect(localStorage.getItem(key + 'a')).toBe('{"tabs":["/users/abc"]}')
})
