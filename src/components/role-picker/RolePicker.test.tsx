import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import RolePicker from './RolePicker'

afterEach(cleanup)

it('exposes a named role picker and submits the selected role id', async () => {
  const formValues: FormData[] = []
  const agent = createAgent()
  render(() => (
    <form
      aria-label="分配角色"
      onSubmit={(event) => {
        event.preventDefault()
        formValues.push(new FormData(event.currentTarget))
      }}
    >
      <RolePicker
        roles={[
          { id: '1', name: '管理员' },
          { id: '2', name: '只读成员' },
        ]}
      />
    </form>
  ))

  await vi.waitFor(() => {
    expect(screen.getByRole('combobox', { name: '角色' })).toHaveAttribute(
      'data-slot',
      'select-trigger',
    )
  })
  const picker = agent.snapshot().find((entry) => entry.component === 'select')
  expect(picker?.label).toBe('角色')

  const choice = picker?.items?.find((entry) => entry.label === '只读成员')
  expect(choice?.value).toBe('2')
  const result = await agent.act({
    steps: [{ ref: '角色', action: 'setValue', args: [choice?.label] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  const form = screen.getByRole<HTMLFormElement>('form', { name: '分配角色' })
  form.requestSubmit()
  expect(formValues.map((data) => data.get('role'))).toEqual(['2'])
})
