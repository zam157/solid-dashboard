import { cleanup, render, screen } from '@solidjs/testing-library'
import { afterEach, expect, it, vi } from 'vitest'
import { stubPopover } from '../testing/test-popover'
import { toast, Toaster } from './Toast'

afterEach(() => {
  toast.dismiss()
  cleanup()
})

it('updates an existing notification, runs its action and dismisses it', async () => {
  stubPopover()
  render(() => <Toaster />)
  const retry = vi.fn()
  const id = toast.info('正在导出', { duration: Infinity })
  expect(await screen.findByText('正在导出')).toBeVisible()
  toast.error('导出失败', { id, action: { label: '重试', onAction: retry }, duration: Infinity })
  expect(await screen.findByText('导出失败')).toBeVisible()
  expect(screen.queryByText('正在导出')).toBeNull()
  screen.getByRole('button', { name: '重试' }).click()
  expect(retry).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(screen.queryByText('导出失败')).toBeNull())
})
