import { cleanup, render, screen, fireEvent } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { createSignal } from 'solid-js'
import { afterEach, expect, it, vi } from 'vitest'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectOptions,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './Select'

afterEach(cleanup)

it('keeps an empty string option distinct from a placeholder and submits controlled changes', async () => {
  const agent = createAgent()
  const items = [
    { value: '', label: '未分类' },
    { value: 'release', label: '版本发布' },
  ]
  render(() => {
    const [category, setCategory] = createSignal('')
    return (
      <form aria-label="公告">
        <Select
          items={items}
          name="category"
          value={category()}
          onValueChange={(value) => setCategory(value ?? '')}
        >
          <SelectOptions items={items} label="公告分类" size="sm" />
        </Select>
        <Select name="other" disabled defaultValue="release" items={items}>
          <SelectOptions items={items} label="不可用" />
        </Select>
      </form>
    )
  })
  const trigger = screen.getByRole('combobox', { name: '公告分类' })
  expect(trigger).toHaveTextContent('未分类')
  expect(trigger).toHaveAttribute('data-size', 'sm')
  expect(screen.getByRole('combobox', { name: '不可用' })).toHaveAttribute('data-disabled')
  const form = screen.getByRole<HTMLFormElement>('form')
  const result = await agent.act({
    steps: [{ ref: '公告分类', action: 'setValue', args: ['版本发布'] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => expect(trigger).toHaveTextContent('版本发布'))
  expect([...new FormData(form)]).toEqual([['category', 'release']])
})

it('exposes grouped choices, disabled items and a placeholder through the composed parts', async () => {
  render(() => (
    <Select placeholder="请选择">
      <SelectTrigger aria-label="分组" aria-invalid="true">
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          <SelectLabel>工作区</SelectLabel>
          <SelectItem value="tasks">任务</SelectItem>
          <SelectItem disabled value="files">
            文件
          </SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="other">其他</SelectItem>
      </SelectContent>
    </Select>
  ))
  const trigger = screen.getByRole('combobox', { name: '分组' })
  expect(trigger).toHaveTextContent('请选择')
  expect(trigger).toHaveAttribute('aria-invalid', 'true')
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  await vi.waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'))
  // jsdom treats native popovers as hidden even when opened.
  const options = await screen.findAllByRole('option', { hidden: true })
  expect(options).toHaveLength(3)
  expect(options[1]).toHaveTextContent('文件')
  expect(options[1]).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByRole('group', { hidden: true })).toHaveAccessibleName('工作区')
})
