import { Title } from '@solidjs/meta'
import type { RouteDefinition } from '@solidjs/router'
import { Button } from '@ui-sdk/solid/button'
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/solid/meter'
import { For, Show, createMemo, createSignal } from 'solid-js'

import { DashboardPanel, PageHeader, StatCard } from '../components/dashboard/Dashboard'
import PeriodPicker from '../components/dashboard/PeriodPicker'
import TrafficChart from '../components/dashboard/TrafficChart'
import DemoAccountPicker from '../components/DemoAccountPicker'
import MemberAvatar from '../components/MemberAvatar'
import MemberList from '../components/MemberList'
import { getDemoTraffic, trafficCsv, trafficReport } from '../lib/traffic'
import { getCurrentUser, getUsers, login, logout } from '../lib/users'
import { paths } from '../router'

export const route = {
  preload: () => {
    void getCurrentUser()
    void getUsers()
    void getDemoTraffic()
  },
} satisfies RouteDefinition

function PeriodChange(props: { current: number; previous: number }) {
  const change = () => (props.current / props.previous - 1) * 100
  return (
    <>
      <span
        class="period-change inline-flex items-center gap-1 font-medium"
        data-down={change() < 0 ? '' : undefined}
      >
        <span
          class={[change() < 0 ? 'i-lucide-trending-down' : 'i-lucide-trending-up', 'size-3.5']}
          aria-hidden="true"
        />
        {change() > 0 ? '+' : ''}
        {change().toFixed(1)}%
      </span>
      较上期
    </>
  )
}

export default function Overview() {
  const currentUser = createMemo(() => getCurrentUser())
  const users = createMemo(() => getUsers())
  const completed = createMemo(() => users().filter((user) => user.title.trim()).length)
  const completion = () => Math.round((completed() * 100) / Math.max(users().length, 1))
  const history = createMemo(() => getDemoTraffic())
  const [days, setDays] = createSignal(30)
  const report = createMemo(() => trafficReport(history(), days()))

  return (
    <div class="overview grid grid-cols-1 gap-5">
      <Title>概览</Title>
      <PageHeader title="工作区概览">
        <div class="report-actions flex items-center gap-2.5">
          <PeriodPicker days={days()} onChange={setDays} />
          <a
            class="export-link inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-sm font-medium text-primary-foreground"
            href={trafficCsv(report().current)}
            download={`访问统计-演示数据-${days()}天.csv`}
            aria-label="导出访问统计 CSV"
          >
            <span class="i-lucide-download size-4" aria-hidden="true" />
            导出
          </a>
        </div>
      </PageHeader>

      <section class="overview-stats grid grid-cols-2 gap-4" aria-label="概览指标">
        <StatCard
          label="总访问量"
          icon="i-lucide-eye"
          value={report().totals.views.toLocaleString('zh-CN')}
        >
          <PeriodChange current={report().totals.views} previous={report().previous.views} />
        </StatCard>
        <StatCard
          label="日均访客"
          icon="i-lucide-mouse-pointer-click"
          value={Math.round(report().totals.visitors)}
        >
          <PeriodChange current={report().totals.visitors} previous={report().previous.visitors} />
        </StatCard>
        <StatCard label="团队成员" icon="i-lucide-users-round" value={users().length}>
          <div class="avatar-stack flex" aria-hidden="true">
            <For each={users().slice(0, 3)} keyed={(user) => user.id}>
              {(user) => <MemberAvatar name={user().name} />}
            </For>
          </div>
          <a class="inline-flex items-center gap-0.5 hover:text-foreground" href={paths.users()}>
            查看<span class="sr-only">成员</span>
            <span class="i-lucide-arrow-up-right size-3" aria-hidden="true" />
          </a>
        </StatCard>
        <StatCard label="简介完成率" icon="i-lucide-contact-round" value={`${completion()}%`}>
          <Meter class="flex-1" aria-label="简介完成率" value={completion()}>
            <MeterTrack class="metric-track">
              <MeterIndicator class="metric-fill" />
            </MeterTrack>
          </Meter>
          {completed()} / {users().length}
        </StatCard>
      </section>

      <TrafficChart rows={report().current} />

      <div class="overview-content grid grid-cols-1 gap-5">
        <DashboardPanel
          title="团队成员"
          actions={
            <a
              class="muted inline-flex items-center gap-1.5 text-xs hover:text-foreground"
              href={paths.users()}
            >
              查看全部 <span class="i-lucide-arrow-right size-3.5" aria-hidden="true" />
            </a>
          }
        >
          <MemberList members={users().slice(0, 5)} />
        </DashboardPanel>

        <DashboardPanel
          id="demo-session-heading"
          title="演示登录"
          actions={
            <span class="session-status" data-signed-in={currentUser() ? '' : undefined}>
              {currentUser() ? '已登录' : '访客模式'}
            </span>
          }
        >
          <div class="session-body">
            <Show
              when={currentUser()}
              fallback={
                <Show when={users().length} fallback={<p class="muted text-sm">暂无可用账号</p>}>
                  <form class="grid gap-3.5" action={login} method="post">
                    <DemoAccountPicker accounts={users()} />
                    <Button class="button button-primary gap-2" type="submit">
                      <span class="i-lucide-log-in size-4" aria-hidden="true" />
                      登录演示
                    </Button>
                    <p class="muted text-xs">登录后可以修改成员姓名。</p>
                  </form>
                </Show>
              }
            >
              {(user) => (
                <div class="grid gap-4">
                  <a
                    class="flex items-center gap-3 text-sm font-medium"
                    href={paths.users(user().id)}
                  >
                    <MemberAvatar name={user().name} />
                    <span class="min-w-0 break-words">{user().name}</span>
                  </a>
                  <p class="muted text-xs">已登录演示账号，可以修改成员姓名。</p>
                  <form action={logout} method="post">
                    <Button class="button button-secondary w-full gap-2" type="submit">
                      <span class="i-lucide-log-out size-4" aria-hidden="true" />
                      退出登录
                    </Button>
                  </form>
                </div>
              )}
            </Show>
          </div>
        </DashboardPanel>
      </div>
    </div>
  )
}
