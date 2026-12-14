import { cleanup, render, waitFor } from '@solidjs/testing-library'
import { afterEach, expect, it } from 'vitest'
import { cleanLayout, createViews, type Views } from './views'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

it('drops obsolete columns and invalid widths while keeping at least one visible column', () => {
  expect(
    cleanLayout({ hidden: ['old', 'name'], widths: { old: 128, name: 180, email: 700 } }, [
      'name',
      'email',
    ]),
  ).toEqual({ hidden: ['name'], widths: { name: 180 }, density: 'normal' })
  expect(cleanLayout({ hidden: ['name'] }, ['name']).hidden).toEqual([])
})

it('restores saved views by table and user, independently of the current layout', async () => {
  let view!: Views
  function mount(key: string) {
    cleanup()
    render(() => {
      view = createViews(
        () => key,
        () => ['name', 'email'],
      )
      return <span>{view.layout().density}</span>
    })
  }
  mount('one:users')
  await waitFor(() => expect(localStorage.getItem('one:users')).toBeTruthy())
  view.resize('name', 220)
  await waitFor(() => expect(view.layout().widths.name).toBe(220))
  view.toggle('email', false)
  await waitFor(() => expect(view.layout().hidden).toEqual(['email']))
  view.save('Compact')
  view.reset()
  await waitFor(() => expect(localStorage.getItem('one:users')).toContain('Compact'))
  for (const key of ['two:users', 'one:roles']) {
    mount(key)
    await waitFor(() => expect(localStorage.getItem(key)).toBeTruthy())
    expect(view.views()).toEqual([])
  }
  mount('one:users')
  await waitFor(() => expect(view.views()).toHaveLength(1))
  expect(view.layout().hidden).toEqual([])
  view.apply(view.views()[0].layout)
  await waitFor(() =>
    expect(view.layout()).toMatchObject({ widths: { name: 220 }, hidden: ['email'] }),
  )
  view.remove('Compact')
  await waitFor(() => expect(view.views()).toEqual([]))
})
