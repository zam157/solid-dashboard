import { cleanup, render, screen } from '@solidjs/testing-library'
import { createAgent } from '@ui-sdk/solid/agent'
import { createSignal } from 'solid-js'
import { afterEach, expect, it, vi } from 'vitest'

import { trafficCsv, trafficReport } from '../../lib/traffic'
import PeriodPicker from './PeriodPicker'
import TrafficChart from './TrafficChart'

afterEach(cleanup)

const rows = Array.from({ length: 30 }, (_, i) => ({
  date: `2026-11-${String(i + 1).padStart(2, '0')}`,
  views: 100 + i,
  visitors: 20 + i,
}))

it('uses consecutive periods and exports only the selected days', () => {
  const { current, totals, previous } = trafficReport(rows, 7)
  expect(totals).toEqual({ views: 882, visitors: 46 })
  expect(previous).toEqual({ views: 833, visitors: 39 })
  const csv = decodeURIComponent(trafficCsv(current)).split('\r\n')
  expect(csv).toHaveLength(8)
  expect(csv[1]).toBe('2026-11-24,123,43')
  expect(csv.at(-1)).toBe('2026-11-30,129,49')
})

it('updates the visible period and daily chart range from the named picker', async () => {
  const agent = createAgent()
  function Report() {
    const [days, setDays] = createSignal(30)
    return (
      <>
        <PeriodPicker days={days()} onChange={setDays} />
        <TrafficChart rows={rows.slice(-days())} />
      </>
    )
  }
  render(() => <Report />)
  const chart = await screen.findByRole('slider', { name: '查看每日访问数据' })
  expect(chart).toHaveAttribute('max', '29')
  expect(screen.getByRole('radio', { name: '近 30 天' })).toHaveAttribute('aria-checked', 'true')
  const result = await agent.act({
    steps: [{ ref: '访问统计范围', action: 'setValue', args: ['近 7 天'] }],
  })
  expect(result.ok, result.error?.message).toBe(true)
  await vi.waitFor(() => {
    expect(screen.getByRole('radio', { name: '近 7 天' })).toHaveAttribute('aria-checked', 'true')
    expect(chart).toHaveAttribute('max', '6')
    expect(screen.getByText('11/24')).toBeInTheDocument()
  })
})
