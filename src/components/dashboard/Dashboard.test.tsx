import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { createSignal } from 'solid-js'
import { afterEach, expect, it, vi } from 'vitest'

import { activityCsv, type Period } from '../../lib/activity'
import PeriodPicker from './PeriodPicker'
import ActivityChart from './ActivityChart'

afterEach(cleanup)

const rows = Array.from({ length: 30 }, (_, i) => ({
  date: `2026-11-${String(i + 1).padStart(2, '0')}`,
  events: 100 + i,
  logins: 20 + i,
  accounts: 4,
}))

it('exports only the displayed dates and daily counts', () => {
  const csv = decodeURIComponent(activityCsv(rows.slice(-7))).split('\r\n')
  expect(csv).toHaveLength(8)
  expect(csv[0]).toContain('日期（北京时间）,成功登录次数,当日登录账号数,审计事件数')
  expect(csv[1]).toBe('2026-11-24,43,4,123')
  expect(csv.at(-1)).toBe('2026-11-30,49,4,129')
})

it('updates the visible period and daily chart range from the named picker', async () => {
  const agent = createAgent()
  function Report() {
    const [days, setDays] = createSignal<Period>(30)
    return (
      <>
        <PeriodPicker days={days()} onChange={setDays} />
        <ActivityChart rows={rows.slice(-days())} />
      </>
    )
  }
  render(() => <Report />)
  const chart = await screen.findByRole('slider', { name: '查看每日活动数据' })
  expect(chart).toHaveAttribute('max', '29')
  expect(screen.getByRole('radio', { name: '近 30 天' })).toHaveAttribute('aria-checked', 'true')
  const result = await agent.act({
    steps: [{ ref: '活动统计范围', action: 'setValue', args: ['近 7 天'] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => {
    expect(screen.getByRole('radio', { name: '近 7 天' })).toHaveAttribute('aria-checked', 'true')
    expect(chart).toHaveAttribute('max', '6')
    expect(screen.getByText('11/24')).toBeInTheDocument()
  })
})
