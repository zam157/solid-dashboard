import { Show } from 'solid-js'
import { ManageDialog, TextField } from '../components/account-form/AccountForm'
import { PageHeader } from '../components/dashboard/Dashboard'
import DataTable from '../components/data-table/DataTable'
import { Can, usePermission } from '../components/permission/Can'
import PermissionTree from '../components/permission/PermissionTree'
import { canDelegate, grants, type Role } from '../lib/access'
import { useWorkspace } from '../lib/workspace'

function RoleEditor(props: { role?: Role }) {
  const { can } = usePermission()
  return (
    <ManageDialog
      action="role"
      trigger={props.role ? '编辑' : '新增角色'}
      secondary={!!props.role}
      title={props.role ? '编辑角色' : '新增角色'}
      label="保存角色"
      id={props.role?.id}
      description={
        can('roles.assignPermissions')
          ? '仅可授予自己拥有的权限，选择操作会自动勾选查看权限。'
          : props.role
            ? '修改名称不会更改原有权限。'
            : '新角色默认可访问概览、个人中心和面向该角色的公告。'
      }
    >
      <Show
        when={!props.role || can('roles.edit')}
        fallback={<p class="text-sm font-medium">{props.role?.name}</p>}
      >
        <TextField name="name" label="角色名称" max={32} value={props.role?.name} />
      </Show>
      <Can permission="roles.assignPermissions">
        <PermissionTree initial={props.role?.permissions ?? []} />
      </Can>
    </ManageDialog>
  )
}

export default function Roles() {
  const { state } = useWorkspace()
  const { any } = usePermission()
  return (
    <div class="grid min-w-0 gap-4">
      <PageHeader title="角色管理" />
      <DataTable
        table="roles"
        label="角色"
        placeholder="搜索角色名称"
        filters={{ all: '全部', builtin: '内置', custom: '自定义' }}
        columns={[
          {
            label: '角色名称',
            sort: 'name',
            cell: (role) => <span class="inline-block min-w-22 font-medium">{role.name}</span>,
          },
          {
            label: '类型',
            sort: 'builtin',
            cell: (role) => (
              <span class="whitespace-nowrap rounded-md border border-border px-2 py-1 text-xs">
                {role.builtin ? '内置' : '自定义'}
              </span>
            ),
          },
          {
            id: 'permissions',
            label: '权限范围',
            cell: (role) => (
              <span class="muted inline-block min-w-40">
                {role.id === 'admin'
                  ? '全部权限，含账号管理和审计日志'
                  : role.permissions.map((key) => grants[key]).join('、') || '仅查看概览'}
              </span>
            ),
          },
          {
            id: 'actions',
            label: '操作',
            cell: (role) => (
              <div class="flex items-center justify-end gap-2 whitespace-nowrap">
                <Show
                  when={
                    any(['roles.edit', 'roles.assignPermissions']) &&
                    !role.builtin &&
                    role.id !== state().actor.role.id &&
                    canDelegate(state().actor, role)
                  }
                  fallback={<span class="muted text-xs">只读</span>}
                >
                  <RoleEditor role={role} />
                </Show>
              </div>
            ),
          },
        ]}
      >
        <Can permission="roles.create">
          <RoleEditor />
        </Can>
      </DataTable>
    </div>
  )
}
