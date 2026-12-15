import { Button } from '@ui-sdk/solid/button'
import { PageContext } from '../lib/drafts'
import { Meter, MeterIndicator, MeterTrack } from '@ui-sdk/solid/meter'
import { For, Show, useContext } from 'solid-js'

import { DashboardPanel, PageHeader, StatCard } from '../components/dashboard/Dashboard'
import ActivitySection from '../components/dashboard/ActivitySection'
import MemberAvatar from '../components/member/MemberAvatar'
import MemberList from '../components/member/MemberList'
import { can, type Workspace } from '../lib/access'
import { useRead, useWorkspace } from '../lib/workspace'
import { paths } from '../router'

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
  return (
    <div class="overview grid grid-cols-1 gap-4">
      <Show
        when={can(actor(), 'audit.read')}
        fallback={
          <>
            <PageHeader title="工作区概览" />
            <Show when={visible()}>
              <section class="overview-stats grid grid-cols-2 gap-4" aria-label="概览指标">
                <MemberStats snapshot={state()} />
              </section>
            </Show>
          </>
        }
      >
        <ActivitySection>
          <Show when={visible()}>
            <MemberStats snapshot={state()} />
          </Show>
        </ActivitySection>
      </Show>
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
              <MemberAvatar image={actor().image} name={actor().name} />
              <div class="min-w-0">
                <p class="truncate text-sm font-medium">{actor().name}</p>
                <p class="muted truncate text-xs">{actor().email}</p>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-border pt-4 text-sm">
              <span class="muted shrink-0">角色</span>
              <span class="truncate">{actor().role.name}</span>
            </div>
            <a
              class="action-link inline-flex w-fit items-center gap-1 text-sm"
              href={paths.profile()}
            >
              个人中心 <span class="i-lucide-arrow-right size-3.5" aria-hidden="true" />
            </a>
          </div>
        </DashboardPanel>
      </div>
    </div>
  )
}

function MemberStats(props: { snapshot: Workspace }) {
  const state = () => props.snapshot
  const users = () => state().users
  const completed = () => state().completed
  const completion = () => Math.round((completed() * 100) / Math.max(state().total, 1))
  return (
    <>
      <StatCard label="团队成员" icon="i-lucide-users-round" value={state().total}>
        <div class="avatar-stack flex" aria-hidden="true">
          <For each={users().slice(0, 3)} keyed={(user) => user.id}>
            {(user) => <MemberAvatar image={user().image} name={user().name} />}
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
    </>
  )
}
