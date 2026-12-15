import { For } from 'solid-js'
import { ManageDialog } from '../components/account-form/AccountForm'
import { Can } from '../components/permission/Can'
import { DashboardPanel } from '../components/dashboard/Dashboard'
import SystemPage, { displayTime } from '../components/system/SystemPage'
import { switches, type Settings as Data, type Switch } from '../lib/system'
import { useRead } from '../lib/workspace'

export default function Settings() {
  const resource = useRead<Data>(
    () => '/api/settings',
    (snapshot) => snapshot.initial?.settings,
  )
  return (
    <SystemPage resource={resource} title="系统参数">
      <DashboardPanel title="业务开关">
        <div class="grid px-5 pb-2">
          <For each={Object.keys(switches) as Switch[]}>
            {(key) => {
              const enabled = () => resource.data()?.flags[key]
              const verb = () => (enabled() ? '关闭' : '开启')
              return (
                <div class="flex flex-wrap items-center gap-3 border-t border-border py-4">
                  <div class="mr-auto">
                    <p class="font-medium">{switches[key]}</p>
                    <code class="muted text-xs">{key}</code>
                  </div>
                  <span class="session-status" data-signed-in={enabled() ? '' : undefined}>
                    {enabled() ? '已开启' : '已关闭'}
                  </span>
                  <Can permission="settings.edit">
                    <ManageDialog
                      action="setting"
                      id={key}
                      trigger={verb()}
                      secondary
                      title={verb() + switches[key]}
                      description="影响所有角色。开启后仍需具备对应操作权限。"
                      label={'确认' + verb()}
                    >
                      <input type="hidden" name="enabled" value={String(!enabled())} />
                    </ManageDialog>
                  </Can>
                </div>
              )
            }}
          </For>
        </div>
      </DashboardPanel>
      <DashboardPanel title="修改记录" actions={<span class="muted text-xs">最近 100 条</span>}>
        <div class="grid px-5 pb-2">
          <For
            each={resource.data()?.history ?? []}
            keyed={(h) => h.id}
            fallback={<p class="muted py-4">暂无修改记录</p>}
          >
            {(h) => (
              <div class="flex flex-wrap items-center gap-2 border-t border-border py-3">
                <span>{h().actor}</span>
                <span class="muted">{h().enabled ? '开启了' : '关闭了'}</span>
                <span>{switches[h().key]}</span>
                <time class="muted ml-auto text-xs">{displayTime(h().time)}</time>
              </div>
            )}
          </For>
        </div>
      </DashboardPanel>
    </SystemPage>
  )
}
