import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'
import { Button } from './Button'
import { Badge } from '../badge/Badge'
import { Input } from '../input/Input'

afterEach(cleanup)

it('keeps controls accessible and passes the input through the form', async () => {
  const agent = createAgent()
  const save = vi.fn()
  render(() => (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save(new FormData(e.currentTarget).get('name'))
      }}
    >
      <Input name="name" aria-label="名称" defaultValue="访客" />
      <Badge variant="outline">内置</Badge>
      <Button type="submit" variant="outline" size="icon" aria-label="保存" />
    </form>
  ))
  expect(screen.getByText('内置')).toHaveAttribute('data-slot', 'badge')
  expect(screen.getByRole('textbox', { name: '名称' })).toHaveClass('field-control')
  expect(screen.getByRole('button', { name: '保存' })).toHaveClass(
    'button-icon',
    'button-secondary',
  )
  const result = await agent.act({ steps: [{ ref: '保存', action: 'press' }] })
  expect(result.ok, result.error?.message).toBe(true)
  expect(save).toHaveBeenCalledWith('访客')
})
