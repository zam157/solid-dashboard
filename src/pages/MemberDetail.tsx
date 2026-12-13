import { Show, createMemo } from 'solid-js'
import MemberAvatar from '../components/MemberAvatar'
import { ManageForm, PasswordField, TextField } from '../components/AccountForm'
import RolePicker from '../components/RolePicker'
import { can, canEdit } from '../lib/access'
import { useWorkspace } from '../lib/workspace'
import { paths } from '../router'

export default function MemberDetail(props: { id: string }) {
  const { state } = useWorkspace()
  const actor = () => state().actor
  const user = createMemo(() => state().users.find((item) => item.id === props.id))
  const manage = () => can(actor(), 'users.manage') && props.id !== actor().id

  return (
    <div class="grid min-w-0 gap-3">
      <a class="action-link inline-flex w-fit items-center gap-1 text-sm" href={paths.users()}>
        <span class="i-lucide-arrow-left size-3.5" aria-hidden="true" />
        返回成员列表
      </a>
      <Show when={user()} fallback={<p class="muted">找不到该成员。</p>}>
        {(member) => (
          <>
            <section class="panel grid min-w-0 gap-5 p-4 lg:p-5">
              <div class="flex min-w-0 items-center gap-3">
                <MemberAvatar name={member().name} large />
                <div class="min-w-0">
                  <h2 class="break-words text-lg font-semibold">{member().name}</h2>
                  <p class="muted break-words text-sm">{member().email}</p>
                  <p class="muted text-xs">
                    {member().roleName} · {member().disabled ? '已停用' : '正常'}
                  </p>
                </div>
              </div>
              <Show
                when={canEdit(actor(), member())}
                fallback={<p class="muted text-sm">{member().title || '暂无简介'}</p>}
              >
                <div class="w-full min-w-0 max-w-md">
                  <ManageForm action="edit" id={props.id} label="保存修改">
                    <TextField label="姓名" name="name" value={member().name} />
                    <TextField
                      label="简介"
                      name="title"
                      value={member().title}
                      max={120}
                      optional
                    />
                    <Show when={manage()}>
                      <RolePicker roles={state().roles} value={member().roleId} />
                    </Show>
                  </ManageForm>
                </div>
              </Show>
            </section>
            <Show when={manage()}>
              <section class="panel grid min-w-0 items-start gap-5 p-4 lg:grid-cols-2 lg:p-5">
                <div class="grid min-w-0 gap-3">
                  <h2 class="font-semibold">重置密码</h2>
                  <ManageForm
                    action="reset"
                    label="重置密码"
                    id={props.id}
                    secondary
                    confirm="重置后将退出该成员的所有会话"
                  >
                    <PasswordField />
                  </ManageForm>
                </div>
                <div class="grid gap-3">
                  <h2 class="font-semibold">账号状态</h2>
                  <Show
                    when={member().disabled}
                    fallback={
                      <ManageForm
                        action="disable"
                        id={props.id}
                        label="停用账号"
                        secondary
                        confirm="停用后该成员将无法登录"
                      />
                    }
                  >
                    <ManageForm action="enable" id={props.id} label="启用账号" secondary />
                  </Show>
                </div>
              </section>
            </Show>
          </>
        )}
      </Show>
    </div>
  )
}
