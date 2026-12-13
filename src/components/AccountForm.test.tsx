import { createAgent } from '@ui-sdk/solid/agent'
import { cleanup, render, screen } from '@solidjs/testing-library'
import { afterEach, expect, it, vi } from 'vitest'
import { CheckField, SubmitForm, TextField } from './AccountForm'

afterEach(cleanup)

it('submits custom grants through named fields without elevated options', async () => {
  const agent = createAgent()
  const values: FormData[] = []
  function record(fields: FormData) {
    values.push(fields)
    return Promise.resolve()
  }
  render(() => (
    <SubmitForm path="/api/manage" label="保存角色" onSave={record}>
      <TextField name="name" label="角色名称" value="编辑" />
      <CheckField name="permissions" value="users.read" label="查看成员" checked />
      <CheckField name="permissions" value="users.edit" label="编辑成员资料" />
    </SubmitForm>
  ))
  const edit = await screen.findByRole('checkbox', { name: '编辑成员资料' })
  edit.click()
  await vi.waitFor(() => expect(edit).toHaveAttribute('aria-checked', 'true'))
  const pressed = await agent.act({ steps: [{ ref: '保存角色', action: 'press' }] })
  expect(pressed.ok, pressed.error?.message).toBe(true)
  await vi.waitFor(() => expect(values).toHaveLength(1))
  expect(values[0].get('name')).toBe('编辑')
  expect(values[0].getAll('permissions')).toEqual(['users.read', 'users.edit'])
})

it('guards duplicate submits before the DOM updates and lets users retry after a failure', async () => {
  const result = Promise.withResolvers<void>()
  const save = vi.fn(() => result.promise)
  render(() => (
    <SubmitForm path="/api/manage" label="提交" onSave={save}>
      <TextField name="name" label="姓名" value="草稿" />
    </SubmitForm>
  ))
  const form = screen.getByRole('button', { name: '提交' }).closest('form')!
  form.requestSubmit()
  form.requestSubmit()
  expect(save).toHaveBeenCalledTimes(1)
  result.reject(new Error('请重试'))
  expect(await screen.findByRole('alert')).toHaveTextContent('请重试')
  expect(screen.getByLabelText('姓名')).toHaveValue('草稿')
  save.mockResolvedValueOnce()
  form.requestSubmit()
  expect(await screen.findByRole('status')).toHaveTextContent('已保存')
  expect(save).toHaveBeenCalledTimes(2)
})
