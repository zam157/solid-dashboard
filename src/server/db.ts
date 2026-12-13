import { createHash, randomUUID } from 'node:crypto'
import {
  builtins,
  can,
  canEdit,
  grants,
  type Grant,
  type Member,
  type Permission,
  type Principal,
  type Role,
  type Workspace,
} from '../lib/access'
import type { Database } from './database'

export class RequestError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

function field(form: FormData, key: string, max = 80, optional = false) {
  const value = form.get(key)
  const text = typeof value === 'string' ? value.trim() : ''
  if ((!optional && !text) || text.length > max) throw new RequestError('请检查必填项和输入长度')
  return text
}

export function passwordOf(form: FormData) {
  const password = form.get('password')
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new RequestError('密码须为 12 至 128 个字符')
  }
  return password
}

function roles({ db }: Database): Role[] {
  const rows = db.prepare('SELECT id, name, permissions FROM dashboard_role ORDER BY name').all()
  return [
    ...builtins,
    ...rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      builtin: false,
      permissions: JSON.parse(String(row.permissions)) as Grant[],
    })),
  ]
}

export async function identify(data: Database, headers: Headers): Promise<Principal | null> {
  const result = await data.auth.api.getSession({ headers })
  if (!result || result.user.banned) return null
  const { user, session } = result
  const role = roles(data).find((item) => item.id === user.role)
  if (!role) return null
  const scope = createHash('sha256')
    .update(JSON.stringify([session.id, user.id, role]))
    .digest('hex')
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role,
    scope,
    expiresAt: session.expiresAt.getTime(),
  }
}

function requireAccess(actor: Principal, permission: Permission) {
  if (!can(actor, permission)) throw new RequestError('没有执行此操作的权限', 403)
}

export function listUsers(data: Database, actor: Principal): Member[] {
  requireAccess(actor, 'users.read')
  const names = new Map(roles(data).map((role) => [role.id, role.name]))
  return data.db
    .prepare('SELECT id, name, email, title, role, banned FROM user ORDER BY createdAt,id')
    .all()
    .map((row) => ({
      id: String(row.id),
      name: String(row.name),
      email: String(row.email),
      title: String(row.title ?? ''),
      roleId: String(row.role),
      roleName: names.get(String(row.role)) ?? '未分配',
      disabled: Boolean(row.banned),
    }))
}

export function workspace(data: Database, actor: Principal): Workspace {
  return {
    actor,
    users: can(actor, 'users.read') ? listUsers(data, actor) : [],
    roles: can(actor, 'roles.read') ? roles(data) : [],
  }
}

function saveRole(data: Database, actor: Principal, form: FormData) {
  requireAccess(actor, 'roles.manage')
  const id = field(form, 'id', 80, true)
  const existing = roles(data)
  if (id && !existing.some((role) => role.id === id && !role.builtin))
    throw new RequestError('无法修改内置或不存在的角色')
  const name = field(form, 'name', 32)
  if (existing.some((role) => role.id !== id && role.name.toLowerCase() === name.toLowerCase()))
    throw new RequestError('角色名称已存在')
  const permissions = (Object.keys(grants) as Grant[]).filter((key) =>
    form.getAll('permissions').includes(key),
  )
  if (permissions.includes('users.edit') && !permissions.includes('users.read'))
    permissions.push('users.read')
  data.db
    .prepare(`INSERT INTO dashboard_role (id,name,permissions) VALUES (?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, permissions=excluded.permissions`)
    .run(id || randomUUID(), name, JSON.stringify(permissions))
}

function roleFrom(data: Database, form: FormData) {
  const role = roles(data).find((role) => role.id === form.get('role'))
  if (!role) throw new RequestError('请选择有效角色')
  return role.id
}

export async function update(data: Database, actor: Principal, headers: Headers, form: FormData) {
  const action = field(form, 'action')
  const { db, auth } = data
  if (action === 'role') return saveRole(data, actor, form)
  if (action === 'create') {
    requireAccess(actor, 'users.manage')
    const email = field(form, 'email', 254).toLowerCase()
    const name = field(form, 'name')
    const password = passwordOf(form)
    const role = roleFrom(data, form)
    await auth.api.createUser({
      body: { email, name, password, data: { role, title: field(form, 'title', 120, true) } },
    })
    return
  }
  const userId = field(form, 'id')
  const target = listUsers(data, actor).find((member) => member.id === userId)
  if (!target) throw new RequestError('成员不存在', 404)
  if (action === 'edit') {
    if (!canEdit(actor, target)) throw new RequestError('没有修改该成员的权限', 403)
    const role = form.has('role') ? roleFrom(data, form) : target.roleId
    if (role !== target.roleId) {
      requireAccess(actor, 'users.manage')
      if (actor.id === userId) throw new RequestError('不能修改自己的角色')
    }
    db.prepare('UPDATE user SET name=?,title=?,role=?,updatedAt=CURRENT_TIMESTAMP WHERE id=?').run(
      field(form, 'name'),
      field(form, 'title', 120, true),
      role,
      userId,
    )
    return
  }
  requireAccess(actor, 'users.manage')
  if (actor.id === userId) throw new RequestError('不能对当前账号执行此操作')
  switch (action) {
    case 'disable':
      await auth.api.banUser({ headers, body: { userId } })
      break
    case 'enable':
      await auth.api.unbanUser({ headers, body: { userId } })
      break
    case 'reset':
      await auth.api.setUserPassword({ headers, body: { userId, newPassword: passwordOf(form) } })
      await auth.api.revokeUserSessions({ headers, body: { userId } })
      break
    default:
      throw new RequestError('未知操作')
  }
}
