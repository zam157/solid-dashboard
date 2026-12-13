import { Button } from '@ui-sdk/solid/button'
import { For, Show, createSignal } from 'solid-js'
import { CheckField, ManageForm, TextField } from '../components/AccountForm'
import { DashboardPanel, PageHeader } from '../components/dashboard/Dashboard'
import { can, grants, type Grant, type Role } from '../lib/access'
import { useWorkspace } from '../lib/workspace'

function RoleEditor(props: { role?: Role; done: () => void }) {
  return (
    <ManageForm action="role" id={props.role?.id} label="保存角色" onSaved={props.done}>
      <TextField name="name" label="角色名称" max={32} value={props.role?.name} />
      <fieldset class="grid gap-2">
        <legend class="mb-2 text-sm font-medium">权限范围</legend>
        <For each={Object.keys(grants) as Grant[]}>
          {(key) => (
            <CheckField
              name="permissions"
              value={key}
              label={grants[key]}
              checked={props.role?.permissions.includes(key)}
            />
          )}
        </For>
      </fieldset>
      <p class="muted text-xs">所有成员均可查看概览。编辑成员资料会同时授予查看成员权限。</p>
    </ManageForm>
  )
}

export default function Roles() {
  const { state } = useWorkspace()
  const [editing, setEditing] = createSignal('')
  const manage = () => can(state().actor, 'roles.manage')
  const done = () => setEditing('')
  return (
    <div class="grid min-w-0 gap-4">
      <PageHeader title="角色管理">
        <Show when={manage()}>
          <Button
            class="button button-primary button-sm"
            onClick={() => setEditing(editing() === 'new' ? '' : 'new')}
          >
            {editing() === 'new' ? '取消' : '新增角色'}
          </Button>
        </Show>
      </PageHeader>
      <Show when={editing() === 'new'}>
        <section class="panel grid gap-3 p-4 lg:p-5">
          <h2 class="font-semibold">新增角色</h2>
          <RoleEditor done={done} />
        </section>
      </Show>
      <DashboardPanel
        title="角色列表"
        actions={<span class="muted text-xs">共 {state().roles.length} 个角色</span>}
      >
        <For each={state().roles} keyed={(role) => role.id}>
          {(role) => (
            <div class="grid gap-3 border-t border-border p-4 lg:px-5">
              <div class="flex items-center justify-between gap-3">
                <div class="grid min-w-0 gap-1">
                  <h3 class="break-words text-sm font-medium">{role().name}</h3>
                  <p class="muted text-xs">
                    {role().id === 'admin'
                      ? '全部权限，含账号和角色管理'
                      : role()
                          .permissions.map((key) => grants[key as Grant])
                          .join('、') || '仅查看概览'}
                  </p>
                </div>
                <Show
                  when={!role().builtin && manage()}
                  fallback={
                    role().builtin ? <span class="muted shrink-0 text-xs">内置</span> : null
                  }
                >
                  <Button
                    class="button button-secondary button-sm shrink-0"
                    onClick={() => setEditing(editing() === role().id ? '' : role().id)}
                  >
                    {editing() === role().id ? '取消' : '编辑'}
                  </Button>
                </Show>
              </div>
              <Show when={editing() === role().id}>
                <RoleEditor role={role()} done={done} />
              </Show>
            </div>
          )}
        </For>
      </DashboardPanel>
    </div>
  )
}
