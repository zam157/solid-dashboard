import { Show, createEffect } from 'solid-js'
import { Button } from '@ui-sdk/solid/button'
import MemberAvatar from '../components/member/MemberAvatar'
import {
  ManageDialog,
  ManageForm,
  PasswordField,
  TextField,
} from '../components/account-form/AccountForm'
import RolePicker from '../components/role-picker/RolePicker'
import { can, canChangeStatus, canEdit } from '../lib/access'
import { useRead, useWorkspace } from '../lib/workspace'
import { paths } from '../router'

export default function MemberDetail(props: { id: string }) {
  const { state, remember } = useWorkspace()
  const actor = () => state().actor
  const {
    data: user,
    pending,
    failed,
    retry,
  } = useRead(
    () => '/api/member?id=' + encodeURIComponent(props.id),
    (snapshot) =>
      snapshot.initial?.member?.id === props.id
        ? snapshot.initial.member
        : snapshot.users.find((item) => item.id === props.id),
  )
  createEffect(
    () => user()?.name,
    (name) => {
      if (name) remember(props.id, name)
    },
  )
  const inScope = () =>
    props.id !== actor().id && state().roles.some((role) => role.id === user()?.roleId)
  const assign = () => can(actor(), 'users.assignRole') && inScope()
  const reset = () => can(actor(), 'users.resetPassword') && inScope()
  const status = () => {
    const row = user()
    return row && canChangeStatus(actor(), row, !row.disabled)
  }

  return (
    <div class="grid min-w-0 gap-3">
      <a class="action-link inline-flex w-fit items-center gap-1 text-sm" href={paths.users()}>
        <span class="i-lucide-arrow-left size-3.5" aria-hidden="true" />
        返回成员列表
      </a>
      <Show when={failed()}>
        <div role="alert">
          读取成员失败。
          <Button class="button button-secondary" onClick={retry}>
            重试
          </Button>
        </div>
      </Show>
      <Show
        when={user()}
        fallback={
          <p class="muted">
            {failed() ? '' : pending() || user() === undefined ? '正在加载…' : '找不到该成员。'}
          </p>
        }
      >
        {(member) => (
          <>
            <section class="panel grid min-w-0 gap-5 p-4 lg:p-5">
              <div class="flex min-w-0 items-center gap-3">
                <MemberAvatar image={member().image} name={member().name} large />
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
                  </ManageForm>
                </div>
              </Show>
            </section>
            <Show when={assign() || reset() || status()}>
              <section class="panel grid min-w-0 items-start gap-5 p-4 lg:grid-cols-2 lg:p-5">
                <Show when={assign()}>
                  <ManageForm action="assign" id={props.id} label="分配角色" secondary>
                    <RolePicker roles={state().roles} value={member().roleId} />
                  </ManageForm>
                </Show>
                <Show when={reset()}>
                  <div class="grid min-w-0 gap-3">
                    <h2 class="font-semibold">重置密码</h2>
                    <div class="flex items-center gap-2">
                      <ManageDialog
                        title="重置密码"
                        trigger="重置密码"
                        action="reset"
                        label="确认重置"
                        description={`为 ${member().name} 设置新密码。`}
                        id={props.id}
                        secondary
                        confirm="重置后将退出该成员的所有会话"
                      >
                        <PasswordField />
                      </ManageDialog>
                    </div>
                  </div>
                </Show>
                <Show when={status()}>
                  <div class="grid justify-items-start gap-3">
                    <h2 class="font-semibold">账号状态</h2>
                    <Show
                      when={member().disabled}
                      fallback={
                        <ManageDialog
                          title="停用账号"
                          trigger="停用账号"
                          description={`将立即退出 ${member().name} 的所有会话。`}
                          action="disable"
                          id={props.id}
                          label="确认停用"
                          secondary
                          confirm="停用后该成员将无法登录"
                        />
                      }
                    >
                      <ManageForm action="enable" id={props.id} label="启用账号" secondary />
                    </Show>
                  </div>
                </Show>
              </section>
            </Show>
          </>
        )}
      </Show>
    </div>
  )
}
