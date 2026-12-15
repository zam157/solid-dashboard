import { Show } from 'solid-js'
import { Can, usePermission } from '../components/permission/Can'
import { ManageDialog, PasswordField, TextField } from '../components/account-form/AccountForm'
import DataTable from '../components/data-table/DataTable'
import MemberActions from '../components/member/MemberActions'
import MemberAvatar from '../components/member/MemberAvatar'
import RolePicker from '../components/role-picker/RolePicker'
import { useWorkspace } from '../lib/workspace'
import { paths } from '../router'

export default function Members() {
  const { state } = useWorkspace()
  const { any, can } = usePermission()
  return (
    <DataTable
      table="users"
      label="成员"
      selection={
        any(['users.enable', 'users.disable']) ||
        (can('users.export') && state().flags?.['users.export'] !== false)
          ? (selection) => <MemberActions selection={selection} />
          : undefined
      }
      placeholder="搜索姓名、邮箱、简介或角色"
      filters={{ all: '全部', active: '正常', disabled: '已停用' }}
      columns={[
        {
          label: '成员',
          sort: 'name',
          cell: (member) => (
            <a
              class="inline-flex min-w-32 items-center gap-2 font-medium hover:underline"
              href={paths.users(member.id)}
            >
              <MemberAvatar image={member.image} name={member.name} />
              {member.name}
            </a>
          ),
        },
        {
          label: '邮箱',
          sort: 'email',
          cell: (member) => <span class="muted whitespace-nowrap">{member.email}</span>,
        },
        {
          label: '角色',
          sort: 'role',
          cell: (member) => <span class="whitespace-nowrap">{member.roleName}</span>,
        },
        {
          label: '状态',
          sort: 'status',
          cell: (member) => (
            <span
              class="session-status whitespace-nowrap"
              data-signed-in={member.disabled ? undefined : ''}
            >
              {member.disabled ? '已停用' : '正常'}
            </span>
          ),
        },
        {
          id: 'actions',
          label: '操作',
          cell: (member) => (
            <a
              class="action-link whitespace-nowrap"
              href={paths.users(member.id)}
              aria-label={'查看 ' + member.name}
            >
              详情
            </a>
          ),
        },
      ]}
    >
      <Show when={can('users.create') && state().flags?.['users.create'] !== false}>
        <ManageDialog
          trigger="新增成员"
          title="新增成员"
          description="设置登录信息和初始角色，成员可在个人中心修改密码。"
          action="create"
          label="创建账号"
        >
          <TextField name="name" label="姓名" />
          <TextField name="email" type="email" label="邮箱" max={254} />
          <Can
            permission="users.assignRole"
            fallback={<p class="muted text-sm">新账号默认为只读成员。</p>}
          >
            <RolePicker roles={state().roles} value="user" />
          </Can>
          <PasswordField />
        </ManageDialog>
      </Show>
    </DataTable>
  )
}
