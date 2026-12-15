import { stubPopover } from '../testing/test-popover'
import { SubmitForm } from '../account-form/AccountForm'
import { createRouter, memoryHistory, useLocation } from '@solidjs/router'
import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { afterEach, expect, it, vi } from 'vitest'

import { createTabState } from './tabState'
import WorkspaceTabs, { type WorkspaceTab } from './WorkspaceTabs'

afterEach(cleanup)

function setup(cacheLimit = 10, onSave?: (form: FormData) => Promise<void>) {
  const history = memoryHistory('/ada')
  const Router = createRouter({ history, routes: [{ path: '/' }, { path: '/:member' }] })
  const home: WorkspaceTab = {
    path: '/',
    label: '概览',
    icon: 'i-lucide-layout-dashboard',
    render: () => <p>首页内容</p>,
  }
  function Workspace() {
    const location = useLocation()
    function current() {
      const path = location.pathname
      if (path === '/') return home
      const label = path.slice(1)
      return {
        path,
        label,
        icon: 'i-lucide-user-round',
        render: () => (
          <SubmitForm path="/api/manage" label="保存" onSave={onSave}>
            <input aria-label={label} name="name" />
          </SubmitForm>
        ),
      }
    }
    const state = createTabState({
      cacheLimit,
      home,
      get current() {
        return current()
      },
    })
    return <WorkspaceTabs state={state} />
  }
  render(() => <Router>{() => <Workspace />}</Router>)
  return history
}

it('keeps separate drafts across route changes and drops the closed page', async () => {
  const history = setup()
  const draft = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  draft.value = 'draft'
  expect(screen.queryByText('首页内容')).not.toBeInTheDocument()
  history.set({ value: '/grace' })
  const second = await screen.findByRole('textbox', { name: 'grace' })
  expect(second).toHaveValue('')
  expect(draft).toBeInTheDocument()
  expect(draft).not.toBeVisible()
  history.back()
  expect(await screen.findByRole('textbox', { name: 'ada' })).toBe(draft)
  expect(draft).toHaveValue('draft')
  expect(screen.getAllByRole('tab')).toHaveLength(3)
  screen.getByRole('button', { name: '关闭 grace' }).click()
  await vi.waitFor(() => expect(second).not.toBeInTheDocument())
  expect(history.get()).toBe('/ada')
  screen.getByRole('button', { name: '关闭 ada' }).click()
  expect(await screen.findByText('首页内容')).toBeVisible()
  expect(draft).not.toBeInTheDocument()
  expect(history.get()).toBe('/')
  expect(screen.queryByRole('button', { name: '关闭 概览' })).not.toBeInTheDocument()
})

it('allows selecting the pinned tab through the named workspace control', async () => {
  const agent = createAgent()
  const history = setup()
  await screen.findByRole('tab', { name: 'ada' })
  const result = await agent.act({
    steps: [{ ref: '已打开的页面', action: 'select', args: ['概览'] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => expect(history.get()).toBe('/'))
  expect(screen.getByRole('tab', { name: '概览' })).toHaveAttribute('aria-selected', 'true')
})

async function menu(label: string, action: string) {
  const tab = screen.getByRole('tab', { name: label })
  tab.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }))
  const item = await screen.findByRole('menuitem', { name: action })
  item.click()
  await vi.waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
}

it('pins background tabs and keeps pinned pages across bulk closes', async () => {
  stubPopover()
  const history = setup()
  const first = await screen.findByRole('textbox', { name: 'ada' })
  history.set({ value: '/grace' })
  await screen.findByRole('textbox', { name: 'grace' })
  await menu('ada', '固定标签页')
  expect(history.get()).toBe('/grace')
  expect(screen.queryByRole('button', { name: '关闭 ada' })).toBeNull()
  await menu('概览', '关闭右侧标签页')
  await vi.waitFor(() => expect(history.get()).toBe('/'))
  expect(screen.getAllByRole('tab')).toHaveLength(2)
  expect(first).toBeInTheDocument()
  await menu('ada', '取消固定')
  expect(screen.getByRole('button', { name: '关闭 ada' })).toBeInTheDocument()
})

it('reloads only the requested page and protects drafts on batch close', async () => {
  stubPopover()
  const history = setup()
  const first = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  first.value = '草稿'
  first.dispatchEvent(new Event('input', { bubbles: true }))
  await vi.waitFor(() => expect(screen.getByRole('img', { name: '未保存' })).toBeInTheDocument())
  const leave = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(leave)
  expect(leave.defaultPrevented).toBe(true)
  history.set({ value: '/grace' })
  const second = await screen.findByRole('textbox', { name: 'grace' })
  await menu('grace', '刷新')
  await vi.waitFor(() => expect(second).not.toBeInTheDocument())
  expect(first).toHaveValue('草稿')
  await menu('概览', '关闭其他标签页')
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('ada')
  screen.getByRole('button', { name: '取消' }).click()
  await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(history.get()).toBe('/grace')
  expect(screen.getAllByRole('tab')).toHaveLength(3)
  await menu('概览', '关闭其他标签页')
  const discard = await screen.findByRole('button', { name: '放弃修改' })
  discard.click()
  await vi.waitFor(() => expect(screen.getAllByRole('tab')).toHaveLength(1))
  expect(first).not.toBeInTheDocument()
  expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
})

it('evicts the least recently visited clean panel, retaining its tab', async () => {
  const history = setup(2)
  const first = await screen.findByRole('textbox', { name: 'ada' })
  history.set({ value: '/grace' })
  const second = await screen.findByRole('textbox', { name: 'grace' })
  history.back()
  await vi.waitFor(() => expect(first).toBeVisible())
  history.set({ value: '/eve' })
  await screen.findByRole('textbox', { name: 'eve' })
  expect(first).toBeInTheDocument()
  expect(second).not.toBeInTheDocument()
  expect(screen.getAllByRole('tab')).toHaveLength(4)
  history.set({ value: '/grace' })
  expect(await screen.findByRole('textbox', { name: 'grace' })).not.toBe(second)
})

it('protects pending and failed submissions and resumes eviction once saved', async () => {
  const pending = Promise.withResolvers<void>()
  const save = vi.fn(() => pending.promise)
  const history = setup(1, save)
  const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  field.value = 'edited'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.form!.requestSubmit()
  const close = screen.getByRole('button', { name: '关闭 ada' })
  await vi.waitFor(() => expect(close).toBeDisabled())
  pending.reject(new Error('保存失败'))
  expect(await screen.findByRole('alert')).toHaveTextContent('保存失败')
  history.set({ value: '/grace' })
  await screen.findByRole('textbox', { name: 'grace' })
  expect(screen.getByText(/缓存已满/)).toBeVisible()
  expect(field).toHaveValue('edited')
  save.mockResolvedValueOnce(undefined)
  field.form!.requestSubmit()
  await vi.waitFor(() => expect(field).not.toBeInTheDocument())
  expect(screen.queryByText(/缓存已满/)).toBeNull()
  expect(screen.getAllByRole('tab')).toHaveLength(3)
})

it('guards Delete but allows a forced session reload', async () => {
  stubPopover()
  setup()
  const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  field.value = 'edited'
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await screen.findByRole('img', { name: '未保存' })
  try {
    document.body.hidden = true
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true)
  } finally {
    document.body.hidden = false
  }
  screen
    .getByRole('tab', { name: /ada/ })
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('ada')
  screen.getByRole('button', { name: '取消' }).click()
  await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(field).toHaveValue('edited')
})

it('reorders with the keyboard without switching tabs or crossing fixed boundaries', async () => {
  stubPopover()
  const history = setup()
  const first = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  first.value = 'draft'
  first.dispatchEvent(new Event('input', { bubbles: true }))
  history.set({ value: '/grace' })
  const tab = await screen.findByRole('tab', { name: 'grace' })
  const order = () => screen.getAllByRole('tab').map((item) => item.textContent)
  const shift = (key: string) =>
    tab.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        altKey: true,
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      }),
    )
  shift('ArrowLeft')
  await vi.waitFor(() => expect(order()).toEqual(['概览', 'grace', 'ada']))
  expect(first).toHaveValue('draft')
  expect(history.get()).toBe('/grace')
  await menu('grace', '固定标签页')
  shift('ArrowRight')
  await vi.waitFor(() => expect(order()).toEqual(['概览', 'grace', 'ada']))
})

it('closes ordinary tabs with the middle button and respects pinned tabs and drafts', async () => {
  stubPopover()
  const history = setup()
  const field = await screen.findByRole<HTMLInputElement>('textbox', { name: 'ada' })
  const middleClick = (element: Element) => {
    for (const type of ['mousedown', 'auxclick']) {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 1 })
      element.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(true)
    }
  }
  history.set({ value: '/grace' })
  await screen.findByRole('textbox', { name: 'grace' })
  const ada = screen.getByRole('tab', { name: 'ada' })
  middleClick(screen.getByRole('tab', { name: '概览' }))
  middleClick(ada)
  await vi.waitFor(() => expect(field).not.toBeInTheDocument())
  expect(history.get()).toBe('/grace')
  const grace = screen.getByRole<HTMLInputElement>('textbox', { name: 'grace' })
  grace.value = 'draft'
  grace.dispatchEvent(new Event('input', { bubbles: true }))
  const marker = await screen.findByRole('img', { name: '未保存' })
  middleClick(marker)
  const discard = await screen.findByRole('button', { name: '放弃修改' })
  discard.click()
  expect(await screen.findByText('首页内容')).toBeVisible()
  expect(history.get()).toBe('/')
})

it('converts only consumable vertical wheel movement to horizontal tab scrolling', async () => {
  setup()
  const strip = await screen.findByRole('tablist')
  Object.defineProperties(strip, { clientWidth: { value: 300 }, scrollWidth: { value: 600 } })
  function wheel(init: WheelEventInit) {
    const event = new WheelEvent('wheel', { cancelable: true, ...init })
    strip.dispatchEvent(event)
    return event.defaultPrevented
  }
  expect(wheel({ deltaY: -20 })).toBe(false)
  expect(wheel({ deltaY: 30 })).toBe(true)
  expect(strip.scrollLeft).toBe(30)
  expect(wheel({ deltaY: -1, deltaMode: 1 })).toBe(true)
  expect(strip.scrollLeft).toBe(14)
  expect(wheel({ deltaY: 10, ctrlKey: true })).toBe(false)
  expect(wheel({ deltaX: 20, deltaY: 5 })).toBe(false)
  strip.scrollLeft = 300
  expect(wheel({ deltaY: 20 })).toBe(false)
})
