import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import { stubPopover } from '../testing/test-popover'
import { Popover, PopoverTrigger, PopoverContent, PopoverTitle, PopoverClose } from './Popover'

afterEach(cleanup)

it('opens a named popover and applies the selected option before closing', async () => {
  stubPopover()
  const pick = vi.fn()
  const agent = createAgent()
  render(() => (
    <Popover>
      <PopoverTrigger>选择图标</PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>图标列表</PopoverTitle>
        <PopoverClose onClick={pick}>首页</PopoverClose>
      </PopoverContent>
    </Popover>
  ))
  const result = await agent.act({ steps: [{ ref: '选择图标', action: 'press' }] })
  expect(result.ok, result.error?.message).toBe(true)
  const choice = await screen.findByRole('button', { name: '首页' })
  choice.click()
  expect(pick).toHaveBeenCalledOnce()
  await vi.waitFor(() => expect(screen.queryByRole('button', { name: '首页' })).toBeNull())
})
