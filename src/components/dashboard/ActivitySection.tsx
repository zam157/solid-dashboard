import { Button, buttonVariants } from '../button/Button'
import { Button as PrimitiveButton } from '@ui-sdk/solid/button'
import { For, Show, createSignal, type ParentProps } from 'solid-js'
import { activityCsv, type ActivityReport, type Period } from '../../lib/activity'
import { useRead } from '../../lib/workspace'
import { paths } from '../../router'
import { DashboardPanel, PageHeader, StatCard } from './Dashboard'
import ActivityChart from './ActivityChart'
import PeriodPicker from './PeriodPicker'

const metrics = [
  { key: 'logins', label: '成功登录', icon: 'i-lucide-log-in' },
  { key: 'accounts', label: '登录账号', icon: 'i-lucide-user-check' },
] as const

const timestamp = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

function PeriodChange(props: { current: number; previous: number }) {
  const difference = () => props.current - props.previous
  const change = () =>
    props.previous
      ? ((difference() / props.previous) * 100).toFixed(1) + '%'
      : String(props.current)
  return (
    <Show when={difference()} fallback="与上期持平">
      较上期
      <span
        class="period-change inline-flex items-center gap-1 font-medium"
        data-down={difference() < 0 ? '' : undefined}
      >
        <span
          class={[difference() < 0 ? 'i-lucide-trending-down' : 'i-lucide-trending-up', 'size-3.5']}
          aria-hidden="true"
        />
        {difference() > 0 ? '+' : ''}
        {change()}
      </span>
    </Show>
  )
}

function RecentActivity(props: { events: ActivityReport['recent'] }) {
  return (
    <DashboardPanel
      title="近期活动"
      actions={
        <a
          class="muted inline-flex items-center gap-1 text-xs hover:text-foreground"
          href={paths.audit()}
        >
          审计日志
          <span class="i-lucide-arrow-right size-3.5" aria-hidden="true" />
        </a>
      }
    >
      <ul class="member-list px-4 pb-2">
        <For
          each={props.events}
          keyed={(event) => event.id}
          fallback={<li class="muted py-12 text-center text-sm">此期间暂无审计记录</li>}
        >
          {(event) => (
            <li class="flex items-center gap-2 py-2">
              <span
                aria-label={event().success ? '成功' : '失败'}
                role="img"
                class={[
                  'size-4 shrink-0',
                  event().success
                    ? 'i-lucide-circle-check muted'
                    : 'i-lucide-circle-alert text-destructive',
                ]}
              />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium">
                  {event().action}
                  {event().success ? '' : '失败'}
                </p>
                <p class="muted truncate text-xs">{event().actor}</p>
              </div>
              <time
                class="muted text-xs tabular-nums"
                datetime={new Date(event().time).toISOString()}
              >
                {timestamp.format(event().time)}
              </time>
            </li>
          )}
        </For>
      </ul>
    </DashboardPanel>
  )
}

export default function ActivitySection(props: ParentProps) {
  const [days, setDays] = createSignal<Period>(30)
  const { data, failed, retry, pending } = useRead<ActivityReport>(
    () => '/api/activity?days=' + days(),
    () => undefined,
  )
  const report = () => (!failed() && data()?.days === days() ? data() : undefined)
  return (
    <>
      <PageHeader title="工作区概览">
        <div class="report-actions flex items-stretch gap-2">
          <PeriodPicker days={days()} onChange={setDays} />
          <Show
            when={report()}
            fallback={
              <Button size="sm" class="gap-1.5" disabled>
                <span class="i-lucide-download size-4" aria-hidden="true" />
                导出
              </Button>
            }
          >
            {(value) => (
              <a
                class={buttonVariants({ size: 'sm', class: 'gap-1.5' })}
                href={activityCsv(value().rows)}
                download={`活动统计-${days()}天.csv`}
                aria-label="导出活动统计 CSV"
              >
                <span class="i-lucide-download size-4" aria-hidden="true" />
                导出
              </a>
            )}
          </Show>
        </div>
      </PageHeader>
      <section class="overview-stats grid grid-cols-2 gap-4" aria-label="概览指标">
        <For each={metrics}>
          {(metric) => (
            <StatCard
              label={metric.label}
              icon={metric.icon}
              value={report()?.current[metric.key].toLocaleString('zh-CN') ?? '—'}
            >
              <Show when={report()}>
                {(value) => (
                  <PeriodChange
                    current={value().current[metric.key]}
                    previous={value().previous[metric.key]}
                  />
                )}
              </Show>
            </StatCard>
          )}
        </For>
        {props.children}
      </section>
      <Show
        when={report()}
        fallback={
          <div class="panel grid h-64 place-items-center text-sm">
            <Show
              when={failed()}
              fallback={
                <span class="muted" role="status">
                  正在加载活动统计…
                </span>
              }
            >
              <div role="alert">
                活动统计加载失败。
                <Button variant="outline" size="sm" class="ml-2" onClick={retry}>
                  重试
                </Button>
              </div>
            </Show>
          </div>
        }
      >
        {(value) => (
          <div class="grid gap-2">
            <div class="activity-panels grid min-w-0 gap-4">
              <ActivityChart rows={value().rows} />
              <RecentActivity events={value().recent} />
            </div>
            <div class="muted flex flex-wrap items-center justify-between gap-1 text-xs">
              <p>按北京时间统计，登录账号在所选期间内去重。审计事件含成功和失败记录。</p>
              <PrimitiveButton
                class="inline-flex items-center gap-1 hover:text-foreground"
                disabled={pending()}
                onClick={retry}
                aria-label="刷新活动统计"
              >
                截至 {timestamp.format(value().asOf)}
                <span
                  class={['i-lucide-refresh-cw size-3', { 'animate-spin': pending() }]}
                  aria-hidden="true"
                />
              </PrimitiveButton>
            </div>
          </div>
        )}
      </Show>
    </>
  )
}
