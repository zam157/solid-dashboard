export const grants = {
  'users.read': '查看成员',
  'users.edit': '编辑成员资料',
  'roles.read': '查看角色',
}
export type Grant = keyof typeof grants
export type Permission = Grant | 'users.manage' | 'roles.manage'

export interface Role {
  id: string
  name: string
  permissions: Permission[]
  builtin: boolean
}

export const builtins: Role[] = [
  {
    id: 'admin',
    name: '管理员',
    permissions: ['users.read', 'users.edit', 'users.manage', 'roles.read', 'roles.manage'],
    builtin: true,
  },
  { id: 'user', name: '只读成员', permissions: ['users.read'], builtin: true },
]

export interface Member {
  id: string
  name: string
  email: string
  title: string
  roleId: string
  roleName: string
  disabled: boolean
}

export interface Principal {
  id: string
  name: string
  email: string
  role: Role
  scope: string
  expiresAt: number
}

export interface Workspace {
  actor: Principal
  users: Member[]
  roles: Role[]
}

export function can(actor: Principal, permission: Permission) {
  return actor.role.permissions.includes(permission)
}

export function canEdit(actor: Principal, target: Member) {
  return can(actor, 'users.edit') && (target.roleId !== 'admin' || can(actor, 'users.manage'))
}

export function pagePermission(page: unknown): Permission | undefined {
  if (page === 'members' || page === 'member') return 'users.read'
  if (page === 'roles') return 'roles.read'
}
