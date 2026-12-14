import { count, eq, sql } from 'drizzle-orm'
import { isAvatar } from '../lib/profile'
import { changeMemberStatus } from './memberActions'
import { revokeDevice } from './profile'
import { roles, user } from './schema'
import { createHash, randomUUID } from 'node:crypto'
import {
  builtins,
  can,
  canEdit,
  grants,
  type Grant,
  type Principal,
  type Workspace,
} from '../lib/access'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'
import { findRole, findMember, previewMembers, usersPage, rolesPage, auditPage } from './tables'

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

export async function identify(data: Database, headers: Headers): Promise<Principal | null> {
  const result = await data.auth.api.getSession({ headers })
  if (!result || result.user.banned) return null
  const { user, session } = result
  const role = await findRole(data, user.role ?? '')
  if (!role) return null
  const scope = createHash('sha256')
    .update(JSON.stringify([session.id, user.id, role]))
    .digest('hex')
  return {
    id: user.id,
    name: user.name,
    image: isAvatar(user.image) ? user.image : null,
    title: user.title ?? '',
    email: user.email,
    role,
    scope,
    expiresAt: session.expiresAt.getTime(),
  }
}

export async function workspace(
  data: Database,
  actor: Principal,
  path?: string,
): Promise<Workspace> {
  const { db } = data
  const visible = can(actor, 'users.read')
  const [stats, initialUsers, preview, customRoles] = await Promise.all([
    visible
      ? db
          .select({ total: count(), completed: count(sql`nullif(trim(${user.title}),'')`) })
          .from(user)
      : [],
    visible && path === '/users' ? usersPage(data, actor) : undefined,
    visible && path !== '/users' ? previewMembers(data, actor) : [],
    can(actor, 'users.manage')
      ? db.select({ id: roles.id, name: roles.name }).from(roles).orderBy(roles.name)
      : [],
  ])
  const result: Workspace = {
    actor,
    users: initialUsers?.rows.slice(0, 5) ?? preview,
    total: stats[0]?.total ?? 0,
    completed: stats[0]?.completed ?? 0,
    roles: can(actor, 'users.manage')
      ? [...builtins.map(({ id, name }) => ({ id, name })), ...customRoles]
      : [],
  }
  if (initialUsers) result.initial = { users: initialUsers }
  if (visible && path?.startsWith('/users/'))
    result.initial = { member: await findMember(data, actor, path.slice(7)) }
  if (path === '/roles' && can(actor, 'roles.read'))
    result.initial = { roles: await rolesPage(data, actor) }
  if (path === '/audit' && can(actor, 'audit.read'))
    result.initial = { audit: await auditPage(data, actor) }
  return result
}

async function saveRole(data: Database, actor: Principal, form: FormData) {
  requireAccess(actor, 'roles.manage')
  const id = field(form, 'id', 80, true)
  const existing = id && (await findRole(data, id))
  if (id && (!existing || existing.builtin)) throw new RequestError('无法修改内置或不存在的角色')
  const name = field(form, 'name', 32)
  if (builtins.some((role) => role.name === name)) throw new RequestError('角色名称已存在')
  const permissions = (Object.keys(grants) as Grant[]).filter((key) =>
    form.getAll('permissions').includes(key),
  )
  if (
    (permissions.includes('users.edit') || permissions.includes('users.export')) &&
    !permissions.includes('users.read')
  )
    permissions.push('users.read')
  const roleId = id || randomUUID()
  try {
    await data.db
      .insert(roles)
      .values({ id: roleId, name, permissions })
      .onConflictDoUpdate({ target: roles.id, set: { name, permissions } })
  } catch (error) {
    if (
      error instanceof Error &&
      error.cause instanceof Error &&
      'code' in error.cause &&
      error.cause.code === '23505'
    )
      throw new RequestError('角色名称已存在')
    throw error
  }
  return roleId
}

async function roleFrom(data: Database, form: FormData) {
  const role = await findRole(data, field(form, 'role'))
  if (!role) throw new RequestError('请选择有效角色')
  return role.id
}

export async function update(data: Database, actor: Principal, headers: Headers, form: FormData) {
  const action = field(form, 'action')
  const { db, auth } = data
  if (action === 'bulkEnable' || action === 'bulkDisable') {
    return changeMemberStatus(data, actor, form, action === 'bulkDisable')
  }
  if (action === 'profile') {
    if (form.get('id') || form.has('role') || form.has('email'))
      throw new RequestError('只能修改本人的姓名、简介和头像', 403)
    const avatar = field(form, 'avatar')
    if (!isAvatar(avatar)) throw new RequestError('请选择预设头像')
    await db
      .update(user)
      .set({
        name: field(form, 'name'),
        title: field(form, 'title', 120, true),
        image: avatar === 'initials' ? null : avatar,
        updatedAt: new Date(),
      })
      .where(eq(user.id, actor.id))
    return actor.id
  }
  if (action === 'revoke') {
    await revokeDevice(data, headers, field(form, 'id'))
    return actor.id
  }
  if (action === 'role') return saveRole(data, actor, form)
  if (action === 'create') {
    requireAccess(actor, 'users.manage')
    const email = field(form, 'email', 254).toLowerCase()
    const name = field(form, 'name')
    const password = passwordOf(form)
    const role = await roleFrom(data, form)
    const result = await auth.api.createUser({
      body: { email, name, password, data: { role, title: field(form, 'title', 120, true) } },
    })
    return result.user.id
  }
  const userId = field(form, 'id')
  const target = await findMember(data, actor, userId)
  if (!target) throw new RequestError('成员不存在', 404)
  if (action === 'edit') {
    if (!canEdit(actor, target)) throw new RequestError('没有修改该成员的权限', 403)
    const role = form.has('role') ? await roleFrom(data, form) : target.roleId
    if (role !== target.roleId) {
      requireAccess(actor, 'users.manage')
      if (actor.id === userId) throw new RequestError('不能修改自己的角色')
    }
    await db
      .update(user)
      .set({
        name: field(form, 'name'),
        title: field(form, 'title', 120, true),
        role,
        updatedAt: new Date(),
      })
      .where(eq(user.id, userId))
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
