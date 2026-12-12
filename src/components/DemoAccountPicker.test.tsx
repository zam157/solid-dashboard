import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import DemoAccountPicker from './DemoAccountPicker'

afterEach(cleanup)

it('exposes a named account picker and submits the selected account id', async () => {
  const formValues: FormData[] = []
  const agent = createAgent()
  render(() => (
    <form
      aria-label="演示登录"
      onSubmit={(event) => {
        event.preventDefault()
        formValues.push(new FormData(event.currentTarget))
      }}
    >
      <DemoAccountPicker
        accounts={[
          { id: '1', name: 'Ada Lovelace' },
          { id: '2', name: 'Grace Hopper' },
        ]}
      />
    </form>
  ))

  await vi.waitFor(() => {
    expect(screen.getByRole('combobox', { name: '示例账号' })).toHaveAttribute(
      'data-slot',
      'select-trigger',
    )
  })
  const picker = agent.snapshot().find((entry) => entry.component === 'select')
  expect(picker?.label).toBe('示例账号')

  const choice = picker?.items?.find((entry) => entry.label === 'Grace Hopper')
  expect(choice?.value).toBe('2')
  const result = await agent.act({
    steps: [{ ref: '示例账号', action: 'setValue', args: [choice?.label] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  const form = screen.getByRole<HTMLFormElement>('form', { name: '演示登录' })
  form.requestSubmit()
  expect(formValues.map((data) => data.get('id'))).toEqual(['2'])
})
