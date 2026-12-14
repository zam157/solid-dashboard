import { For, Show } from 'solid-js'
import { CheckField, ManageDialog, TextField } from '../components/account-form/AccountForm'
import { PageHeader } from '../components/dashboard/Dashboard'
import DataTable from '../components/data-table/DataTable'
import { can, grants, type Grant, type Role } from '../lib/access'
import { useWorkspace } from '../lib/workspace'

function RoleEditor(props: { role?: Role }) {
  return (
    <ManageDialog
      action="role"
      trigger={props.role ? '编辑' : '新增角色'}
      secondary={!!props.role}
      title={props.role ? '编辑角色' : '新增角色'}
      label="保存角色"
      id={props.role?.id}
      description="所有成员均可查看概览。编辑或导出成员会同时授予查看成员权限。"
    >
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
    </ManageDialog>
  )
}

export default function Roles() {
  const { state } = useWorkspace()
  const manage = () => can(state().actor, 'roles.manage')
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
                  : role.permissions.map((key) => grants[key as Grant]).join('、') || '仅查看概览'}
              </span>
            ),
          },
          {
            id: 'actions',
            label: '操作',
            cell: (role) => (
              <div class="flex items-center justify-end gap-2 whitespace-nowrap">
                <Show
                  when={manage() && !role.builtin}
                  fallback={<span class="muted text-xs">只读</span>}
                >
                  <RoleEditor role={role} />
                </Show>
              </div>
            ),
          },
        ]}
      >
        <Show when={manage()}>
          <RoleEditor />
        </Show>
      </DataTable>
    </div>
  )
}
