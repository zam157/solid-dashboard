import { readMenu, saveMenu } from './menu'
import { manageFile, listFiles, saveProfile } from './files'
import { avatarUrl } from '../lib/files'
import { flags, changeSetting, settings } from './settings'
import { editCatalog, catalog } from './dictionaries'
import { editNotice, bulletin } from './notices'
import { and, count, eq, sql } from 'drizzle-orm'
import { schemas, parseForm, FormError } from '../lib/forms'
import { isAvatar } from '../lib/profile'
import { changeMemberStatus } from './memberActions'
import { revokeDevice } from './profile'
import { account, session, roles, user } from './schema'
import { createHash, randomUUID } from 'node:crypto'
import {
  builtins,
  can,
  canEdit,
  canDelegate,
  permissions as keys,
  withDependencies,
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
    image: isAvatar(user.image) || avatarUrl(user.image) ? user.image : null,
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
  const needsRoles = can(actor, 'users.assignRole') || can(actor, 'users.resetPassword')
  const [stats, initialUsers, preview, customRoles, currentFlags, menu] = await Promise.all([
    visible
      ? db
          .select({ total: count(), completed: count(sql`nullif(trim(${user.title}),'')`) })
          .from(user)
      : [],
    visible && path === '/users' ? usersPage(data, actor) : undefined,
    visible && path !== '/users' ? previewMembers(data, actor) : [],
    needsRoles ? db.select().from(roles).orderBy(roles.name) : [],
    flags(data),
    readMenu(data, actor),
  ])
  const result: Workspace = {
    flags: currentFlags,
    menu,
    actor,
    users: initialUsers?.rows.slice(0, 5) ?? preview,
    total: stats[0]?.total ?? 0,
    completed: stats[0]?.completed ?? 0,
    roles: needsRoles
      ? [...builtins, ...customRoles]
          .filter((role) => canDelegate(actor, role))
          .map(({ id, name }) => ({ id, name }))
      : [],
  }
  if (path === '/dictionaries' && can(actor, 'dictionaries.read'))
    result.initial = { dictionaries: await catalog(data, actor) }
  if (path === '/settings' && can(actor, 'settings.read'))
    result.initial = { settings: await settings(data, actor) }
  if (path === '/files' && can(actor, 'files.read'))
    result.initial = { files: await listFiles(data, actor) }
  if (path === '/notices') result.initial = { notices: await bulletin(data, actor) }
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
  const id = field(form, 'id', 80, true)
  const assign = can(actor, 'roles.assignPermissions')
  const rename = can(actor, 'roles.edit')
  if (!id) requireAccess(actor, 'roles.create')
  else if (!rename && !assign) throw new RequestError('没有修改角色的权限', 403)
  const existing = id ? await findRole(data, id) : undefined
  if (id && (!existing || existing.builtin)) throw new RequestError('无法修改内置或不存在的角色')
  if (existing && (existing.id === actor.role.id || !canDelegate(actor, existing)))
    throw new RequestError('不能修改本人或权限超出范围的角色', 403)
  const name = existing
    ? (parseForm(schemas.updateRole, form).name ?? existing.name)
    : parseForm(schemas.role, form).name
  if (existing && name !== existing.name && !rename)
    throw new RequestError('没有修改角色名称的权限', 403)
  if (builtins.some((role) => role.name === name)) throw new FormError({ name: '角色名称已存在' })
  const submitted = form.getAll('permissions')
  if (submitted.length && !assign) throw new RequestError('无权为角色分配权限', 403)
  const permissions = assign
    ? withDependencies(keys.filter((key) => submitted.includes(key)))
    : (existing?.permissions ?? [])
  if (permissions.some((key) => !can(actor, key)))
    throw new RequestError('不可授予本人没有的权限', 403)
  const roleId = id || randomUUID()
  try {
    if (existing) {
      const updated = await data.db
        .update(roles)
        .set({ name, permissions })
        .where(
          and(
            eq(roles.id, id),
            eq(roles.name, existing.name),
            eq(roles.permissions, existing.permissions),
          ),
        )
        .returning({ id: roles.id })
      if (!updated.length) throw new RequestError('角色已变化，请刷新后重试')
    } else await data.db.insert(roles).values({ id: roleId, name, permissions })
  } catch (error) {
    if (
      error instanceof Error &&
      error.cause instanceof Error &&
      'code' in error.cause &&
      error.cause.code === '23505'
    )
      throw new FormError({ name: '角色名称已存在' })
    throw error
  }
  return roleId
}

async function roleFrom(data: Database, actor: Principal, id: string) {
  requireAccess(actor, 'users.assignRole')
  const role = await findRole(data, id)
  if (!role) throw new FormError({ role: '请选择有效角色' })
  if (!canDelegate(actor, role)) throw new RequestError('不能分配该角色', 403)
  return role.id
}

export async function update(data: Database, actor: Principal, headers: Headers, form: FormData) {
  const action = field(form, 'action')
  const { db, auth } = data
  if (['dictionary', 'option', 'deleteOption', 'deleteDictionary'].includes(action))
    return editCatalog(data, actor, action, field(form, 'id', 80, true), form)
  if (action === 'menu') return saveMenu(data, actor, form)
  if (action === 'setting') return changeSetting(data, actor, field(form, 'id'), form)
  if (['publish', 'readNotice', 'withdraw'].includes(action))
    return editNotice(data, actor, action, field(form, 'id', 80, true), form)
  if (action === 'enable' || action === 'disable') {
    return changeMemberStatus(data, actor, form, action === 'disable', field(form, 'id'))
  }
  if (action === 'bulkEnable' || action === 'bulkDisable') {
    return changeMemberStatus(data, actor, form, action === 'bulkDisable')
  }
  if (action === 'uploadFile' || action === 'deleteFile')
    return manageFile(data, actor, form, action === 'deleteFile')
  if (action === 'profile') return saveProfile(data, actor, form)
  if (action === 'revoke') {
    await revokeDevice(data, headers, field(form, 'id'))
    return actor.id
  }
  if (action === 'role') return saveRole(data, actor, form)
  if (action === 'create') {
    requireAccess(actor, 'users.create')
    if (!(await flags(data))['users.create']) throw new RequestError('系统已关闭新增成员', 403)
    const { email, name, password, title, role: requested } = parseForm(schemas.create, form)
    const role = requested === 'user' ? 'user' : await roleFrom(data, actor, requested)
    const result = await auth.api.createUser({
      body: { email, name, password, data: { role, title } },
    })
    return result.user.id
  }
  const userId = field(form, 'id')
  const target = await findMember(data, actor, userId)
  if (!target) throw new RequestError('成员不存在', 404)
  if (action === 'edit' || action === 'assign') {
    if (action === 'edit' && !canEdit(actor, target))
      throw new RequestError('没有修改该成员的权限', 403)
    const changes: Partial<Pick<typeof user.$inferInsert, 'role' | 'name' | 'title'>> = {}
    const input =
      action === 'edit' ? parseForm(schemas.edit, form) : parseForm(schemas.assign, form)
    if ('name' in input) {
      changes.name = input.name
      changes.title = input.title
    }
    if (input.role) {
      const role = await roleFrom(data, actor, input.role)
      if (actor.id === userId) throw new RequestError('不能修改自己的角色')
      await checkTargetRole(data, actor, target.roleId)
      changes.role = role
    }
    const updated = await db
      .update(user)
      .set({ ...changes, updatedAt: new Date() })
      .where(and(eq(user.id, userId), eq(user.role, target.roleId)))
      .returning({ id: user.id })
    if (!updated.length) throw new RequestError('成员角色已变更，请刷新后重试')
    return
  }
  if (action !== 'reset') throw new RequestError('未知操作')
  requireAccess(actor, 'users.resetPassword')
  if (actor.id === userId) throw new RequestError('不能对当前账号执行此操作')
  await checkTargetRole(data, actor, target.roleId)
  const hash = await (await auth.$context).password.hash(parseForm(schemas.reset, form).password)
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ role: user.role })
      .from(user)
      .where(eq(user.id, userId))
      .for('update')
    if (current?.role !== target.roleId) throw new RequestError('成员角色已变更，请刷新后重试')
    const updated = await tx
      .update(account)
      .set({ password: hash, updatedAt: new Date() })
      .where(and(eq(account.userId, userId), eq(account.providerId, 'credential')))
      .returning({ id: account.id })
    if (!updated.length) throw new RequestError('该成员没有密码账号')
    await tx.delete(session).where(eq(session.userId, userId))
  })
}

async function checkTargetRole(data: Database, actor: Principal, id: string) {
  const role = await findRole(data, id)
  if (!role || !canDelegate(actor, role)) throw new RequestError('目标成员的角色超出授权范围', 403)
}
