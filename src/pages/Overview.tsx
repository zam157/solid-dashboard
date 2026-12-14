import { Button } from '@ui-sdk/solid/button'
import { PageContext } from '../lib/drafts'
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/solid/meter'
import { For, Show, createMemo, createSignal, useContext } from 'solid-js'

import { DashboardPanel, PageHeader, StatCard } from '../components/dashboard/Dashboard'
import PeriodPicker from '../components/dashboard/PeriodPicker'
import TrafficChart from '../components/dashboard/TrafficChart'
import MemberAvatar from '../components/member/MemberAvatar'
import MemberList from '../components/member/MemberList'
import { getDemoTraffic, trafficCsv, trafficReport } from '../lib/traffic'
import { can, type Workspace } from '../lib/access'
import { SubmitForm, TextField, PasswordField } from '../components/account-form/AccountForm'
import { useRead, useWorkspace } from '../lib/workspace'
import { paths } from '../router'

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
  const { state } = useWorkspace()
  const page = useContext(PageContext)
  return (
    <Show when={page?.fresh} fallback={<OverviewContent snapshot={state()} />}>
      <ReloadedOverview />
    </Show>
  )
}

function ReloadedOverview() {
  const { data, failed, retry } = useRead<Workspace>(
    () => '/api/workspace',
    () => undefined,
  )
  return (
    <>
      <Show when={failed()}>
        <p role="alert" class="text-sm">
          概览更新失败。
          <Button class="button button-secondary button-sm" onClick={retry}>
            重试
          </Button>
        </p>
      </Show>
      <Show when={data()} fallback={failed() ? null : <p role="status">正在加载…</p>}>
        {(snapshot) => <OverviewContent snapshot={snapshot()} />}
      </Show>
    </>
  )
}

function OverviewContent(props: { snapshot: Workspace }) {
  const state = () => props.snapshot
  const actor = () => state().actor
  const users = () => state().users
  const visible = () => can(actor(), 'users.read')
  const completed = () => state().completed
  const completion = () => Math.round((completed() * 100) / Math.max(state().total, 1))
  const history = createMemo(() => getDemoTraffic())
  const [days, setDays] = createSignal(30)
  const report = createMemo(() => trafficReport(history(), days()))

  return (
    <div class="overview grid grid-cols-1 gap-4">
      <PageHeader title="工作区概览">
        <div class="report-actions flex items-stretch gap-2">
          <PeriodPicker days={days()} onChange={setDays} />
          <a
            class="button button-primary button-sm gap-1.5"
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
        <Show when={visible()}>
          <StatCard label="团队成员" icon="i-lucide-users-round" value={state().total}>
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
            {completed()} / {state().total}
          </StatCard>
        </Show>
      </section>

      <div class="grid gap-2">
        <TrafficChart rows={report().current} />
        <p class="muted text-xs">访问量与访客数为演示数据。</p>
      </div>

      <div class={['grid grid-cols-1 gap-4', { 'overview-content': visible() }]}>
        <Show when={visible()}>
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
        </Show>
        <DashboardPanel
          title="当前账号"
          actions={
            <span class="session-status" data-signed-in="">
              已登录
            </span>
          }
        >
          <div class="session-body grid gap-4">
            <div class="flex items-center gap-3">
              <MemberAvatar name={actor().name} />
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{actor().name}</p>
                <p class="muted truncate text-xs">{actor().email}</p>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <span class="muted shrink-0">角色</span>
              <span class="truncate">{actor().role.name}</span>
            </div>
            <details class="text-sm">
              <summary class="font-medium">修改我的密码</summary>
              <div class="mt-3">
                <SubmitForm path="/api/password" label="修改密码">
                  <input type="hidden" name="scope" value={actor().scope} />
                  <TextField
                    label="当前密码"
                    type="password"
                    name="currentPassword"
                    max={128}
                    autocomplete="current-password"
                  />
                  <PasswordField />
                  <p class="muted text-xs">保存后会退出其他设备，并重新加载工作区。</p>
                </SubmitForm>
              </div>
            </details>
          </div>
        </DashboardPanel>
      </div>
    </div>
  )
}
