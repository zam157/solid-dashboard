import type { Page, Tables } from './tables'

export const grants = {
  'users.read': '查看成员',
  'users.export': '导出成员',
  'users.edit': '编辑成员资料',
  'roles.read': '查看角色',
}
export type Grant = keyof typeof grants
export type Permission = Grant | 'audit.read' | 'users.manage' | 'roles.manage'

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
    permissions: [
      'users.read',
      'users.edit',
      'users.manage',
      'users.export',
      'roles.read',
      'roles.manage',
      'audit.read',
    ],
    builtin: true,
  },
  { id: 'user', name: '只读成员', permissions: ['users.read'], builtin: true },
]

export interface Member {
  id: string
  name: string
  image?: string | null
  email: string
  title: string
  roleId: string
  roleName: string
  disabled: boolean
}

export interface Principal {
  id: string
  name: string
  image?: string | null
  email: string
  title?: string
  role: Role
  scope: string
  expiresAt: number
}

export interface Workspace {
  actor: Principal
  users: Member[]
  roles: Pick<Role, 'id' | 'name'>[]
  total: number
  completed: number
  initial?: { [K in keyof Tables]?: Page<Tables[K]> } & { member?: Member | null }
}

export function can(actor: Principal, permission: Permission) {
  return actor.role.permissions.includes(permission)
}

export function canEdit(actor: Principal, target: Member) {
  return can(actor, 'users.edit') && (target.roleId !== 'admin' || can(actor, 'users.manage'))
}

export function pagePermission(page: unknown): Permission | undefined {
  if (page === 'members' || page === 'member') return 'users.read'
  if (page === 'audit') return 'audit.read'
  if (page === 'roles') return 'roles.read'
}
