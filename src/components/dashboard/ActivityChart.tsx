import { Slider, SliderControl, SliderThumb, SliderTrack } from '@ui-sdk/solid/slider'
import { For, createMemo, createSignal, createUniqueId } from 'solid-js'

import type { ActivityDay } from '../../lib/activity'
import { DashboardPanel } from './Dashboard'
import './activity-chart.css'

const series = [
  { key: 'events', label: '审计事件' },
  { key: 'logins', label: '成功登录' },
] as const

function linePath(values: number[], ceiling: number) {
  const step = 1000 / (values.length - 1)
  const y = (index: number) => 200 * (1 - values[index] / ceiling)
  let path = `M0,${y(0)}`
  for (let i = 1; i < values.length; i++) {
    const x = step * i
    path += ` C${x - step * 0.6},${y(i - 1)} ${x - step * 0.4},${y(i)} ${x},${y(i)}`
  }
  return path
}

export default function ActivityChart(props: { rows: ActivityDay[] }) {
  const id = createUniqueId()
  const [index, setIndex] = createSignal(0)
  const last = () => props.rows.length - 1
  const active = () => Math.min(index(), last())
  const selected = () => props.rows[active()]
  const ceiling = createMemo(
    () => Math.max(1, Math.ceil(Math.max(...props.rows.map((row) => row.events)) / 4)) * 4,
  )
  const ticks = createMemo(() =>
    Array.from({ length: 7 }, (_, i) =>
      props.rows[Math.round((i * last()) / 6)].date.slice(5).replace('-', '/'),
    ),
  )
  const format = (i: number) => {
    const row = props.rows[i]
    return row
      ? `${row.date}，审计事件 ${row.events}，成功登录 ${row.logins}，登录账号 ${row.accounts}`
      : ''
  }

  return (
    <DashboardPanel
      title="活动趋势"
      actions={
        <div class="flex items-center gap-4 text-xs">
          <For each={series}>
            {(item) => (
              <span class="muted flex items-center gap-1.5">
                <span class="chart-dot" data-series={item.key} />
                {item.label}
              </span>
            )}
          </For>
        </div>
      }
    >
      <div class="activity-chart muted text-xs tabular-nums">
        <div class="chart-plot relative">
          <div
            class="pointer-events-none absolute inset-0 flex flex-col justify-between"
            aria-hidden="true"
          >
            <For each={[4, 3, 2, 1, 0]}>
              {(level) => (
                <div class="chart-guide">
                  <span>{(level * ceiling()) / 4}</span>
                </div>
              )}
            </For>
          </div>
          <svg
            class="absolute inset-0 size-full"
            viewBox="0 0 1000 200"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <For each={series}>
              {(item) => {
                const path = createMemo(() =>
                  linePath(
                    props.rows.map((row) => row[item.key]),
                    ceiling(),
                  ),
                )
                const gradient = `area-${id}-${item.key}`
                return (
                  <g data-series={item.key}>
                    <defs>
                      <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                        <stop offset="0%" stop-color="currentColor" stop-opacity="0.32" />
                        <stop offset="100%" stop-color="currentColor" stop-opacity="0.01" />
                      </linearGradient>
                    </defs>
                    <path d={`${path()} L1000,200 H0 Z`} fill={`url(#${gradient})`} />
                    <path
                      d={path()}
                      stroke="currentColor"
                      fill="none"
                      stroke-width="2"
                      vector-effect="non-scaling-stroke"
                    />
                  </g>
                )
              }}
            </For>
          </svg>
          <Slider
            class="absolute inset-0"
            min={0}
            max={last()}
            value={active()}
            format={format}
            onValueChange={(value) => setIndex(value)}
          >
            <SliderControl
              class="size-full cursor-crosshair"
              onPointerMove={(event) => {
                if (event.pointerType !== 'mouse' || event.buttons) return
                const box = event.currentTarget.getBoundingClientRect()
                const fraction = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
                setIndex(Math.round(fraction * last()))
              }}
            >
              <SliderTrack class="relative size-full">
                <SliderThumb class="size-1" aria-label="查看每日活动数据" />
              </SliderTrack>
            </SliderControl>
          </Slider>
          <div
            class="chart-cursor"
            aria-hidden="true"
            style={{ left: `${(100 * active()) / last()}%` }}
          >
            <For each={series}>
              {(item) => (
                <span
                  class="chart-dot"
                  data-series={item.key}
                  style={{ top: `${100 * (1 - selected()[item.key] / ceiling())}%` }}
                />
              )}
            </For>
          </div>
          <div
            class="chart-tooltip"
            data-left={active() > last() / 2 ? '' : undefined}
            aria-hidden="true"
            style={{ '--cursor': `${(100 * active()) / last()}%` }}
          >
            <p>{selected().date}</p>
            <For each={series}>
              {(item) => (
                <div class="mt-2 flex items-center gap-2">
                  <span class="chart-dot" data-series={item.key} />
                  {item.label}
                  <strong class="ml-auto text-foreground">{selected()[item.key]}</strong>
                </div>
              )}
            </For>
            <div class="mt-2 flex justify-between border-t border-border pt-2">
              登录账号<strong class="text-foreground">{selected().accounts}</strong>
            </div>
          </div>
        </div>
        <div class="chart-dates mt-3 flex justify-between" aria-hidden="true">
          <For each={ticks()}>{(tick) => <span>{tick}</span>}</For>
        </div>
      </div>
    </DashboardPanel>
  )
}
