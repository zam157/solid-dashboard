import { stubPopover } from '../testing/test-popover'
import { cleanup, render, screen, within } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from './Dialog'

afterEach(cleanup)

it('opens a named dialog and closes it with the default close button', async () => {
  stubPopover()
  const agent = createAgent()
  render(() => (
    <Dialog>
      <DialogTrigger>查看详情</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>成员详情</DialogTitle>
          <DialogDescription>当前成员信息</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  ))
  const result = await agent.act({ steps: [{ ref: '查看详情', action: 'press' }] })
  expect(result.ok, result.error?.message).toBe(true)
  const dialog = await screen.findByRole('dialog', { name: '成员详情' })
  expect(dialog).toHaveAccessibleDescription('当前成员信息')
  within(dialog).getByRole('button', { name: '关闭' }).click()
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})

it('allows a custom footer without a second close button', async () => {
  stubPopover()
  render(() => (
    <Dialog defaultOpen>
      <DialogContent showCloseButton={false} size="lg">
        <DialogTitle>预览</DialogTitle>
        <DialogFooter>
          <DialogClose>完成</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  ))
  const dialog = await screen.findByRole('dialog', { name: '预览' })
  expect(dialog).toHaveAttribute('data-size', 'lg')
  expect(within(dialog).getAllByRole('button')).toHaveLength(1)
  within(dialog).getByRole('button', { name: '完成' }).click()
  await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
})
