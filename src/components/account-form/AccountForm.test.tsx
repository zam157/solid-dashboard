import { toast, Toaster } from '../toast/Toast'
import { stubPopover } from '../testing/test-popover'
import { createAgent } from '@ui-sdk/solid/agent'
import { cleanup, render, screen, fireEvent, within } from '@solidjs/testing-library'
import { afterEach, expect, it, vi } from 'vitest'
import { schemas, FormError } from '../../lib/forms'
import { CheckField, SubmitForm, TextField } from './AccountForm'

afterEach(() => {
  toast.dismiss()
  cleanup()
})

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
  stubPopover()
  render(() => <Toaster />)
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
  expect(await within(form).findByRole('alert')).toHaveTextContent('请重试')
  expect(screen.getByLabelText('姓名')).toHaveValue('草稿')
  save.mockResolvedValueOnce()
  form.requestSubmit()
  expect(await screen.findByText('已保存')).toBeVisible()
  expect(save).toHaveBeenCalledTimes(2)
})

it('shows all field errors, focuses the first one and accepts corrected values', async () => {
  const save = vi.fn(async () => {})
  render(() => (
    <SubmitForm schema={schemas.login} path="/api/login" label="登录" onSave={save}>
      <TextField name="email" label="邮箱" type="email" />
      <TextField name="password" label="密码" type="password" />
    </SubmitForm>
  ))
  const email = screen.getByLabelText('邮箱')
  const password = screen.getByLabelText('密码')
  const submit = screen.getByRole('button', { name: '登录' })
  fireEvent.input(email, { target: { value: 'bad' } })
  fireEvent.input(password, { target: { value: 'tiny' } })
  submit.click()
  expect(await screen.findByText('请输入有效的邮箱地址')).toBeVisible()
  expect(screen.getByText('密码至少 12 个字符')).toBeVisible()
  expect(email).toHaveFocus()
  expect(email).toHaveAttribute('aria-invalid', 'true')
  expect(email).toHaveAccessibleDescription('请输入有效的邮箱地址')
  expect(save).not.toHaveBeenCalled()
  fireEvent.input(email, { target: { value: 'user@example.com' } })
  await vi.waitFor(() => expect(screen.queryByText('请输入有效的邮箱地址')).toBeNull())
  expect(password).toHaveValue('tiny')
  fireEvent.input(password, { target: { value: 'long-enough-password' } })
  await vi.waitFor(() => expect(screen.queryByText('密码至少 12 个字符')).toBeNull())
  submit.click()
  await vi.waitFor(() => expect(save).toHaveBeenCalledOnce())
})

it('keeps the draft on a server-side field error and allows retry', async () => {
  stubPopover()
  render(() => <Toaster />)
  const save = vi
    .fn(async () => {})
    .mockRejectedValueOnce(new FormError({ name: '角色名称已存在' }))
  render(() => (
    <SubmitForm schema={schemas.role} path="/api/manage" label="保存角色" onSave={save}>
      <TextField name="name" label="角色名称" value="管理员" />
    </SubmitForm>
  ))
  const button = screen.getByRole('button', { name: '保存角色' })
  button.click()
  expect(await screen.findByText('角色名称已存在')).toBeVisible()
  const name = screen.getByLabelText('角色名称')
  expect(name).toHaveFocus()
  expect(name).toHaveValue('管理员')
  fireEvent.input(name, { target: { value: '编辑' } })
  await vi.waitFor(() => expect(screen.queryByText('角色名称已存在')).toBeNull())
  button.click()
  expect(await screen.findByText('已保存')).toBeVisible()
})
