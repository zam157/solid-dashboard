import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import { stubPopover } from '../testing/test-popover'
import ThemeToggle from './ThemeToggle'

afterEach(() => {
  cleanup()
  delete document.documentElement.dataset.theme
  document.cookie = 'dashboard-theme=; Max-Age=0; Path=/'
})

it('marks the saved theme and persists each selection without navigating', async () => {
  stubPopover()
  document.documentElement.dataset.theme = 'light'
  const agent = createAgent()
  render(() => <ThemeToggle />)
  const trigger = await screen.findByRole('button', { name: '切换主题' })
  expect(agent.snapshot().some((item) => item.label === '切换主题')).toBe(true)
  let previous = '亮色'
  for (const [label, value] of [
    ['跟随系统', 'system'],
    ['暗色', 'dark'],
    ['亮色', 'light'],
  ]) {
    trigger.click()
    const current = await screen.findByRole('menuitemradio', { name: previous })
    expect(current).toHaveAttribute('aria-checked', 'true')
    screen.getByRole('menuitemradio', { name: label }).click()
    await vi.waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    expect(document.documentElement.dataset.theme).toBe(value)
    expect(document.cookie).toContain('dashboard-theme=' + value)
    previous = label
  }
})
