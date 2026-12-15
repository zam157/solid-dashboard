import type { Catalog, Settings, Bulletin, Flags } from './system'
import type { Page, Tables } from './tables'

export const grants = {
  'menus.read': '查看菜单配置',
  'menus.edit': '修改菜单配置',
  'files.read': '查看与下载本人文件',
  'files.upload': '上传文件',
  'files.delete': '删除文件',
  'files.all': '访问所有成员的文件',
  'dictionaries.read': '查看字典',
  'dictionaries.edit': '维护字典和选项',
  'dictionaries.delete': '删除字典和选项',
  'settings.read': '查看系统参数',
  'settings.edit': '修改系统参数',
  'notices.publish': '发布和撤回本人公告',
  'users.read': '查看成员',
  'users.create': '新增成员',
  'users.edit': '编辑成员资料',
  'users.enable': '启用成员',
  'users.disable': '停用成员',
  'users.resetPassword': '重置密码',
  'users.assignRole': '分配角色',
  'users.export': '导出成员',
  'roles.read': '查看角色',
  'roles.create': '新增角色',
  'roles.edit': '编辑角色名称',
  'roles.assignPermissions': '分配权限',
  'audit.read': '查看审计日志',
}
export type Grant = keyof typeof grants
export type Permission = Grant
export const permissions = Object.keys(grants) as Permission[]
export const permissionGroups = [
  {
    label: '成员管理',
    read: 'users.read',
    keys: permissions.filter((key) => key.startsWith('users.')),
  },
  {
    label: '角色管理',
    read: 'roles.read',
    keys: permissions.filter((key) => key.startsWith('roles.')),
  },
  {
    label: '字典管理',
    read: 'dictionaries.read',
    keys: ['dictionaries.read', 'dictionaries.edit', 'dictionaries.delete'],
  },
  {
    label: '文件管理',
    read: 'files.read',
    keys: ['files.read', 'files.upload', 'files.delete', 'files.all'],
  },
  { label: '菜单管理', read: 'menus.read', keys: ['menus.read', 'menus.edit'] },
  { label: '系统参数', read: 'settings.read', keys: ['settings.read', 'settings.edit'] },
  { label: '通知公告', read: 'notices.publish', keys: ['notices.publish'] },
  { label: '审计日志', read: 'audit.read', keys: ['audit.read'] },
] satisfies { label: string; read: Permission; keys: Permission[] }[]

export function withDependencies(input: Permission[]) {
  const result = new Set(input)
  for (const group of permissionGroups) {
    if (group.keys.some((key) => result.has(key))) result.add(group.read)
  }
  return [...result]
}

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
    permissions,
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
  menu?: import('./menu').MenuConfig
  flags?: Flags
  actor: Principal
  users: Member[]
  roles: Pick<Role, 'id' | 'name'>[]
  total: number
  completed: number
  initial?: { [K in keyof Tables]?: Page<Tables[K]> } & {
    member?: Member | null
    dictionaries?: Catalog
    settings?: Settings
    files?: import('./files').FileEntry[]
    notices?: Bulletin
  }
}

export function can(actor: Principal, permission: Permission) {
  return actor.role.permissions.includes(permission)
}

export function canDelegate(actor: Principal, role: Pick<Role, 'id' | 'permissions'>) {
  return (
    actor.role.id === 'admin' ||
    (role.id !== 'admin' && role.permissions.every((key) => can(actor, key)))
  )
}

export function canChangeStatus(
  actor: Principal,
  target: Pick<Member, 'id' | 'roleId'>,
  disable: boolean,
) {
  return (
    target.id !== actor.id &&
    (target.roleId !== 'admin' || actor.role.id === 'admin') &&
    can(actor, disable ? 'users.disable' : 'users.enable')
  )
}

export function canEdit(actor: Principal, target: Member) {
  return can(actor, 'users.edit') && (target.roleId !== 'admin' || actor.role.id === 'admin')
}

export function pagePermission(page: unknown): Permission | undefined {
  if (page === 'members' || page === 'member') return 'users.read'
  if (page === 'dictionaries') return 'dictionaries.read'
  if (page === 'settings') return 'settings.read'
  if (page === 'files') return 'files.read'
  if (page === 'menus') return 'menus.read'
  if (page === 'audit') return 'audit.read'
  if (page === 'roles') return 'roles.read'
}
