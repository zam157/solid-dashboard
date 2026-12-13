import { Button } from '@ui-sdk/solid/button'
import { Input } from '@ui-sdk/solid/input'
import { createMemo, createSignal, Show } from 'solid-js'
import { DashboardPanel } from '../components/dashboard/Dashboard'
import { ManageForm, PasswordField, TextField } from '../components/AccountForm'
import RolePicker from '../components/RolePicker'
import MemberList from '../components/MemberList'
import { can } from '../lib/access'
import { useWorkspace } from '../lib/workspace'

export default function Members() {
  const { state } = useWorkspace()
  const [search, setSearch] = createSignal('')
  const [creating, setCreating] = createSignal(false)
  const users = createMemo(() => {
    const needle = search().trim().toLowerCase()
    return state().users.filter((user) =>
      [user.name, user.email, user.title, user.roleName].some((field) =>
        field.toLowerCase().includes(needle),
      ),
    )
  })
  return (
    <div class="grid min-w-0 gap-4">
      <div class="flex items-center justify-between gap-3">
        <Input
          type="search"
          value={search()}
          aria-label="搜索成员"
          placeholder="搜索姓名、邮箱或角色"
          class="field-control min-w-0 max-w-sm"
          onValueChange={(value) => setSearch(value)}
        />
        <Show when={can(state().actor, 'users.manage')}>
          <Button
            class="button button-primary shrink-0"
            aria-expanded={creating() ? 'true' : 'false'}
            onClick={() => setCreating(!creating())}
          >
            {creating() ? '取消' : '新增成员'}
          </Button>
        </Show>
      </div>
      <Show when={creating()}>
        <DashboardPanel title="新增成员">
          <div class="px-4 pb-4 lg:px-5">
            <ManageForm
              action="create"
              label="创建账号"
              onSaved={() => {
                setCreating(false)
                setSearch('')
              }}
            >
              <div class="grid gap-3 lg:grid-cols-2">
                <TextField name="name" label="姓名" />
                <TextField name="email" type="email" label="邮箱" max={254} />
                <RolePicker roles={state().roles} value="user" />
                <PasswordField />
              </div>
            </ManageForm>
          </div>
        </DashboardPanel>
      </Show>
      <DashboardPanel
        title="成员列表"
        actions={<span class="muted text-sm">共 {users().length} 人</span>}
      >
        <MemberList members={users()} />
      </DashboardPanel>
    </div>
  )
}
