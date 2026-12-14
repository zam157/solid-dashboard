import { Button } from '@ui-sdk/solid/button'
import { For, Show } from 'solid-js'
import type { LoginSession } from '../../lib/profile'
import { useRead } from '../../lib/workspace'
import { ManageDialog } from '../account-form/AccountForm'
import { DashboardPanel } from '../dashboard/Dashboard'

const time = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'short',
  timeStyle: 'short',
  hour12: false,
})

export default function Devices() {
  const { data, pending, failed, retry } = useRead<LoginSession[]>(
    () => '/api/devices',
    () => undefined,
  )
  return (
    <DashboardPanel
      title="登录设备"
      actions={
        <Button
          class="button button-sm button-secondary gap-2"
          disabled={pending()}
          onClick={retry}
        >
          <span class="i-lucide-refresh-cw size-3.5" aria-hidden="true" />
          刷新
        </Button>
      }
    >
      <Show when={failed()}>
        <p role="alert" class="field-error px-4 pt-3">
          会话更新失败，请刷新重试。
        </p>
      </Show>
      <Show
        when={data()}
        fallback={
          !failed() && (
            <p role="status" class="muted p-4 text-sm">
              正在读取会话…
            </p>
          )
        }
      >
        {(devices) => (
          <ul class="divide-y divide-border">
            <For each={devices()} keyed={(item) => item.id}>
              {(item) => (
                <li class="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span
                    class="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"
                    aria-hidden="true"
                  >
                    <span
                      class={[item().mobile ? 'i-lucide-smartphone' : 'i-lucide-monitor', 'size-4']}
                    />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="text-sm font-medium">{item().device}</p>
                    <p class="muted mt-1 text-xs">
                      登录于 {time.format(item().createdAt)} · 到期于{' '}
                      {time.format(item().expiresAt)}（北京时间）
                    </p>
                  </div>
                  <Show
                    when={!item().current}
                    fallback={
                      <span class="session-status" data-signed-in="">
                        当前会话
                      </span>
                    }
                  >
                    <ManageDialog
                      action="revoke"
                      id={item().id}
                      secondary
                      trigger="撤销"
                      title="撤销登录会话？"
                      label="确认撤销"
                      description={
                        item().device +
                        ' 于 ' +
                        time.format(item().createdAt) +
                        ' 登录，撤销后需要重新登录。'
                      }
                    />
                  </Show>
                </li>
              )}
            </For>
          </ul>
        )}
      </Show>
    </DashboardPanel>
  )
}
