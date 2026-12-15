import { defaultLayout, type MenuConfig } from '../lib/menu'
import sharp from 'sharp'
import { activityReport } from './activity'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { user, session, audit } from './schema'
import { afterAll, afterEach, beforeEach, expect, it } from 'vitest'
import { snapshot } from './snapshot'
import { handleApi } from './api'
import { initializeAdmin, openDatabase, type Database } from './database'

const origin = 'http://localhost:3000'
const secret = randomUUID()
const password = randomUUID()
const email = 'admin@example.com'
let data: Database
let directory: string
let databaseUrl: string

const testUrl = process.env.TEST_DATABASE_URL
if (!testUrl) throw new Error('请配置独立的 TEST_DATABASE_URL')
const cluster = new Pool({ connectionString: testUrl })
const databases: string[] = []
async function temporaryDatabase() {
  const name = 'test_' + randomUUID().replaceAll('-', '')
  const url = new URL(testUrl!)
  url.pathname = '/' + name
  await cluster.query('CREATE DATABASE ' + name)
  databases.push(name)
  return url.href
}
afterAll(() => cluster.end())
beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'dashboard-'))
  databaseUrl = await temporaryDatabase()
  data = openDatabase(secret, origin, databaseUrl)
  await migrate(data.db, { migrationsFolder: 'drizzle' })
  await initializeAdmin(data, email, password)
})
afterEach(async () => {
  await data?.close()
  for (const name of databases.splice(0)) await cluster.query('DROP DATABASE ' + name)
  rmSync(directory, { recursive: true, force: true })
})

function call(endpoint: string, cookie = '', fields?: Record<string, string>, source = origin) {
  return handleApi(
    data,
    new Request(origin + '/api/' + endpoint, {
      method: fields ? 'POST' : 'GET',
      headers: { cookie, origin: source },
      body: fields ? new URLSearchParams(fields) : undefined,
    }),
  )
}

async function login(address = email, pass = password) {
  const response = await call('login', '', { email: address, password: pass })
  expect(response.status, await response.text()).toBe(200)
  const cookies = response.headers.getSetCookie()
  expect(cookies.join(' ')).toContain('HttpOnly')
  const cookie = cookies.map((entry) => entry.split(';')[0]).join('; ')
  const scope = await (await call('session', cookie)).json()
  expect(scope).toBeTruthy()
  return {
    cookie,
    scope,
    manage: (fields: Record<string, string>) => call('manage', cookie, { scope, ...fields }),
  }
}

it('keeps an administrator and session through restart, rejects repeat initialization and logout replay', async () => {
  const admin = await login()
  await data.close()
  data = openDatabase(secret, origin, databaseUrl)
  await expect(initializeAdmin(data, email, password)).rejects.toThrow('已有账号')
  expect(await (await call('session', admin.cookie)).json()).toBe(admin.scope)
  expect((await call('logout', admin.cookie, {})).status).toBe(200)
  expect((await call('users', admin.cookie)).status).toBe(401)
})

it('refreshes overview data only for a valid workspace session', async () => {
  expect((await call('workspace')).status).toBe(401)
  const { cookie } = await login()
  const stale = new Request(origin + '/api/workspace', {
    headers: { cookie, 'x-workspace-scope': 'stale' },
  })
  expect((await handleApi(data, stale)).status).toBe(409)
  expect(await (await call('workspace', cookie)).json()).toMatchObject({ total: 1, completed: 0 })
})

it('denies anonymous, tampered, expired and cross-origin requests', async () => {
  expect((await call('users')).status).toBe(401)
  expect((await call('manage', '', { action: 'create' })).status).toBe(401)
  expect((await call('login', '', { email, password }, 'https://example.net')).status).toBe(403)
  const admin = await login()
  expect((await call('users', admin.cookie + 'x')).status).toBe(401)
  await data.db.update(session).set({ expiresAt: new Date(0) })
  expect((await call('users', admin.cookie)).status).toBe(401)
})

it('protects administrator operations and revokes sessions on password reset', async () => {
  const admin = await login()
  const address = 'reader@example.com'
  const result = await admin.manage({
    action: 'create',
    name: 'Reader',
    email: address,
    password,
    role: 'user',
  })
  const body = await result.json()
  expect(body.users).toHaveLength(2)
  const id = body.users.find((member: { email: string }) => member.email === address).id
  expect((await admin.manage({ action: 'disable', id: body.actor.id })).status).toBe(400)
  const reader = await login(address)
  expect((await reader.manage({ action: 'edit', name: 'No', id })).status).toBe(403)
  expect((await reader.manage({ action: 'reset', password, id })).status).toBe(403)
  expect((await call('roles', reader.cookie)).status).toBe(403)
  const next = randomUUID()
  expect((await admin.manage({ action: 'reset', id, password: next })).status).toBe(200)
  expect((await call('users', reader.cookie)).status).toBe(401)
  await login(address, next)
})

it('blocks disabled members until re-enabled', async () => {
  const admin = await login()
  const address = 'other@example.com'
  const result = await admin.manage({
    action: 'create',
    name: 'Other',
    email: address,
    password,
    role: 'user',
  })
  const id = (await result.json()).users.find(
    (member: { email: string }) => member.email === address,
  ).id
  const fresh = await login(address)
  expect((await admin.manage({ action: 'disable', id })).status).toBe(200)
  expect((await call('users', fresh.cookie)).status).toBe(401)
  expect((await call('login', '', { email: address, password })).status).toBe(400)
  expect((await admin.manage({ action: 'enable', id })).status).toBe(200)
  const enabled = await (await call('users', admin.cookie)).json()
  expect(enabled.rows.find((member: { id: string }) => member.id === id).disabled).toBe(false)
})

it('enforces custom grants on every request and rejects stale drafts', async () => {
  const admin = await login()
  const created = await (
    await admin.manage({ action: 'role', name: 'Editor', permissions: 'users.edit' })
  ).json()
  const role = created.roles.at(-1).id
  const address = 'editor@example.com'
  const result = await (
    await admin.manage({ action: 'create', name: 'Editor', email: address, password, role })
  ).json()
  const id = result.users.find((member: { email: string }) => member.email === address).id
  const editor = await login(address)
  expect(
    (await editor.manage({ action: 'create', name: 'No', password, email: 'other@example.com' }))
      .status,
  ).toBe(403)
  const lookup = 'member-names?id=' + id + '&id=missing'
  expect((await call(lookup)).status).toBe(401)
  expect(await (await call(lookup, editor.cookie)).json()).toEqual([{ id, name: 'Editor' }])
  expect((await editor.manage({ action: 'edit', id, name: 'Edited' })).status).toBe(200)
  expect((await editor.manage({ action: 'edit', id, name: 'Edited', role: 'admin' })).status).toBe(
    403,
  )
  expect((await editor.manage({ action: 'role', name: 'Admin' })).status).toBe(403)
  expect((await admin.manage({ action: 'role', id: role, name: 'Viewer' })).status).toBe(200)
  expect((await call('users', editor.cookie)).status).toBe(403)
  expect((await call(lookup, editor.cookie)).status).toBe(403)
  expect((await editor.manage({ action: 'edit', id, name: 'Stale' })).status).toBe(409)
})

it('requires the current password and rotates the session after a password change', async () => {
  const admin = await login()
  const changed = randomUUID()
  const fields = {
    scope: admin.scope,
    currentPassword: 'not-the-password',
    password: changed,
    confirmPassword: changed,
  }
  expect((await call('password', admin.cookie, fields)).ok).toBe(false)
  const mismatch = await call('password', admin.cookie, {
    ...fields,
    currentPassword: password,
    confirmPassword: password,
  })
  expect(mismatch.status).toBe(400)
  const response = await call('password', admin.cookie, {
    ...fields,
    currentPassword: password,
    confirmPassword: changed,
  })
  expect(response.status).toBe(200)
  expect(response.headers.getSetCookie().length).toBeGreaterThan(0)
  expect((await call('users', admin.cookie)).status).toBe(401)
  await login(email, changed)
})

it('denies stale forms after switching accounts and scopes read-only responses', async () => {
  const admin = await login()
  const address = 'readonly@example.com'
  await admin.manage({
    action: 'create',
    name: 'Read only',
    email: address,
    password,
    role: 'user',
  })
  const user = await login(address)
  expect(
    (await call('manage', admin.cookie, { scope: user.scope, action: 'role', name: 'Role' }))
      .status,
  ).toBe(409)
  expect(
    (
      await user.manage({
        action: 'create',
        email: 'another@example.com',
        name: 'More',
        password,
        role: 'admin',
      })
    ).status,
  ).toBe(403)
  const users = await (await call('users', user.cookie)).json()
  expect(Object.keys(users.rows[0]).sort()).toEqual([
    'disabled',
    'email',
    'id',
    'image',
    'name',
    'roleId',
    'roleName',
    'title',
  ])
})

it('limits repeated login attempts and never accepts an account id as a login', async () => {
  for (let attempt = 0; attempt < 3; attempt++) {
    const response = await call('login', '', { id: '1' })
    expect(response.status).toBe(400)
    expect(response.headers.getSetCookie()).toHaveLength(0)
  }
  expect((await call('login', '', { email, password })).status).toBe(429)
})

it('protects built-in roles and cannot grant administrative actions to a custom role', async () => {
  const admin = await login()
  expect((await admin.manage({ action: 'role', id: 'admin', name: 'Changed' })).status).toBe(400)
  const result = await admin.manage({
    action: 'role',
    name: 'Limited',
    permissions: 'users.manage',
  })
  expect(result.ok).toBe(true)
  expect((await admin.manage({ action: 'role', name: 'lImItEd' })).status).toBe(400)
  const listing = await (await call('roles?filter=custom', admin.cookie)).json()
  expect(listing.rows[0].permissions).toEqual([])
})

it('paginates stable filtered results without exposing all profiles in the workspace', async () => {
  const admin = await login()
  await data.db.insert(user).values(
    Array.from({ length: 13 }, (_, i) => {
      const name = 'Member' + String(i).padStart(2, '0')
      return { id: randomUUID(), name, email: name + '@example.com', banned: i === 12 }
    }),
  )
  const result = await (await admin.manage({ action: 'role', name: 'Support' })).json()
  expect(result.users).toHaveLength(5)
  expect(result.total).toBe(14)
  const page = await (
    await call('users?q=member&filter=active&sort=name&direction=desc&page=2&size=5', admin.cookie)
  ).json()
  expect(page).toMatchObject({ page: 2, total: 12, size: 5 })
  expect(page.rows.map((row: { name: string }) => row.name)).toEqual([
    'Member06',
    'Member05',
    'Member04',
    'Member03',
    'Member02',
  ])
  const member = await (await call('member?id=' + page.rows[0].id, admin.cookie)).json()
  expect(member.name).toBe('Member06')
  const roles = await (await call('roles?filter=custom&q=supp', admin.cookie)).json()
  expect(roles).toMatchObject({ total: 1, rows: [{ name: 'Support' }] })
  for (const invalid of [
    'sort=constructor',
    'size=9999',
    'page=-2',
    'filter=unknown',
    'direction=other',
  ])
    expect((await call('users?' + invalid, admin.cookie)).status).toBe(400)
  expect((await (await call('users?q=%25', admin.cookie)).json()).total).toBe(0)
})

it('restricts audit history and excludes passwords, session data and failed form contents', async () => {
  const admin = await login()
  const address = 'reader@example.com'
  await admin.manage({ action: 'create', name: 'Reader', email: address, password, role: 'user' })
  await call('login', '', { email: address, password: 'incorrect-password' })
  const reader = await login(address)
  expect((await call('audit', reader.cookie)).status).toBe(403)
  expect((await call('audit')).status).toBe(401)
  expect((await reader.manage({ action: 'reset', id: 'private-input', password })).ok).toBe(false)
  const history = await (await call('audit', admin.cookie)).json()
  expect(history.rows).toContainEqual(
    expect.objectContaining({
      actor: '管理员',
      action: '创建成员',
      success: true,
      target: expect.stringContaining('Reader'),
    }),
  )
  const failures = await (await call('audit?filter=failure', admin.cookie)).json()
  expect(failures.rows).toMatchObject([
    { actor: 'Reader', action: '重置密码', success: false },
    { actor: '未登录', action: '登录', success: false },
  ])
  const raw = JSON.stringify(await data.db.select().from(audit))
  for (const value of [
    password,
    address,
    'incorrect-password',
    'private-input',
    reader.scope,
    reader.cookie,
  ])
    expect(raw).not.toContain(value)
})

it('restores an online PostgreSQL backup to a new database with usable accounts and revoked sessions', async () => {
  const admin = await login()
  await admin.manage({ action: 'role', name: 'Operations', permissions: 'users.edit' })
  const backup = join(directory, 'backup.dump')
  const restored = await temporaryDatabase()
  await snapshot(databaseUrl, backup, 'backup')
  await expect(snapshot(databaseUrl, backup, 'restore')).rejects.toThrow('已存在')
  await admin.manage({ action: 'role', name: 'After snapshot' })
  await snapshot(restored, backup, 'restore')
  expect(await (await call('session', admin.cookie)).json()).toBe(admin.scope)
  await data.close()
  data = openDatabase(secret, origin, restored)
  expect(await (await call('session', admin.cookie)).json()).toBeNull()
  const fresh = await login()
  const roles = await (await call('roles?filter=custom', fresh.cookie)).json()
  expect(roles.rows).toMatchObject([
    { name: 'Operations', permissions: ['users.edit', 'users.read'] },
  ])
  expect((await (await call('audit?q=保存角色', fresh.cookie)).json()).total).toBe(1)
})

it('allows self-service without member access and keeps identity and privileges server-owned', async () => {
  const admin = await login()
  const created = await (await admin.manage({ action: 'role', name: 'Limited' })).json()
  const role = created.roles.at(-1).id
  const address = 'limited@example.com'
  await admin.manage({ action: 'create', name: 'Limited', email: address, password, role })
  const limited = await login(address)
  expect((await call('users', limited.cookie)).status).toBe(403)
  const fields = { action: 'profile', name: 'Updated', title: 'Engineer', avatar: 'cat' }
  expect((await limited.manage({ ...fields, id: created.actor.id })).status).toBe(403)
  expect((await limited.manage({ ...fields, role: 'admin' })).status).toBe(403)
  expect((await limited.manage({ ...fields, email: 'bad@example.com' })).status).toBe(403)
  expect((await limited.manage({ ...fields, avatar: 'https://example.org/image' })).status).toBe(
    400,
  )
  expect((await limited.manage({ ...fields, scope: 'expired' })).status).toBe(409)
  expect((await limited.manage(fields)).status).toBe(200)
  const profile = await (await call('workspace', limited.cookie)).json()
  expect(profile.actor).toMatchObject({
    name: 'Updated',
    image: 'cat',
    title: 'Engineer',
    email: address,
    role: { id: role },
  })
  expect(profile.users).toEqual([])
  expect((await (await call('workspace', admin.cookie)).json()).actor.name).toBe('管理员')
  expect(
    (await (await limited.manage({ ...fields, avatar: 'initials' })).json()).actor.image,
  ).toBeNull()
})

it('lists only personal devices and revokes a different session without exposing tokens', async () => {
  expect((await call('devices')).status).toBe(401)
  const admin = await login()
  const address = 'viewer@example.com'
  await admin.manage({ action: 'create', name: 'Viewer', email: address, password, role: 'user' })
  const first = await login(address)
  const second = await login(address)
  const devices = await (await call('devices', first.cookie)).json()
  expect(devices).toHaveLength(2)
  expect(devices[0].current).toBe(true)
  expect(devices[1].current).toBe(false)
  expect(Object.keys(devices[0]).sort()).toEqual([
    'createdAt',
    'current',
    'device',
    'expiresAt',
    'id',
    'mobile',
  ])
  const revoke = { action: 'revoke', id: devices[1].id }
  expect((await admin.manage(revoke)).status).toBe(404)
  expect((await first.manage({ ...revoke, id: devices[0].id })).status).toBe(400)
  expect((await first.manage({ ...revoke, scope: 'expired' })).status).toBe(409)
  expect((await call('devices', second.cookie)).status).toBe(200)
  expect((await first.manage(revoke)).status).toBe(200)
  expect((await call('devices', second.cookie)).status).toBe(401)
  expect(await (await call('devices', first.cookie)).json()).toHaveLength(1)
})

function memberRequest(
  client: Awaited<ReturnType<typeof login>>,
  action: string,
  ids: string[],
  params: Record<string, string> = {},
) {
  const body = new URLSearchParams({ scope: client.scope, action, ...params })
  for (const id of ids) body.append('memberId', id)
  return handleApi(
    data,
    new Request(origin + (action === 'export' ? '/api/export' : '/api/manage'), {
      method: 'POST',
      headers: { origin, cookie: client.cookie },
      body,
    }),
  )
}

it('checks every member before a batch, revokes sessions and audits each changed account', async () => {
  const admin = await login()
  const address = 'reader@example.com'
  await admin.manage({ action: 'create', name: 'Reader', email: address, password, role: 'user' })
  const reader = await login(address)
  const other = randomUUID()
  await data.db.insert(user).values({ id: other, name: 'Other', email: 'other@example.com' })
  const accounts = await data.db.select().from(user)
  const self = accounts.find((row) => row.email === email)!.id
  const ids = [accounts.find((row) => row.email === address)!.id, other]
  expect((await memberRequest(reader, 'bulkDisable', [other])).status).toBe(403)
  expect((await memberRequest(reader, 'export', [], { range: 'filtered' })).status).toBe(403)
  for (const invalid of [self, other, 'missing']) {
    expect((await memberRequest(admin, 'bulkDisable', [...ids, invalid])).status).toBe(400)
  }
  expect((await call('users', reader.cookie)).status).toBe(200)
  expect((await memberRequest(admin, 'bulkDisable', ids)).status).toBe(200)
  expect((await call('users', reader.cookie)).status).toBe(401)
  expect((await memberRequest(admin, 'bulkDisable', ids)).status).toBe(400)
  expect((await memberRequest(admin, 'bulkEnable', ids)).status).toBe(200)
  expect((await data.db.select().from(user)).every((row) => !row.banned)).toBe(true)
  const events = await data.db.select().from(audit)
  for (const action of ['批量停用', '批量启用']) {
    const changes = events.filter((row) => row.success && row.action === action)
    expect(changes).toHaveLength(2)
    for (const id of ids) expect(changes.some((row) => row.target.includes(id))).toBe(true)
  }
})

it('exports matching members across pages or just selected rows and escapes formula cells', async () => {
  const admin = await login()
  const rows = Array.from({ length: 13 }, (_, i) => ({
    id: randomUUID(),
    name: 'Member' + String(i).padStart(2, '0'),
    email: i + '@example.com',
    banned: i === 12,
    title: ' =SUM("1",2)',
  }))
  await data.db.insert(user).values(rows)
  const fields = {
    range: 'filtered',
    q: 'member',
    filter: 'active',
    sort: 'name',
    direction: 'desc',
  }
  const csv = await memberRequest(admin, 'export', [], fields)
  expect(csv.headers.get('content-type')).toContain('text/csv')
  const lines = (await csv.text()).split('\r\n')
  expect(lines).toHaveLength(13)
  expect(lines[1]).toContain('Member11')
  expect(lines[12]).toContain('Member00')
  expect(lines[1]).toContain(`"' =SUM(""1"",2)"`)
  const selected = { ...fields, range: 'selected' }
  const one = await memberRequest(admin, 'export', [rows[3].id], selected)
  expect((await one.text()).split('\r\n')).toEqual([lines[0], lines[9]])
  expect((await memberRequest(admin, 'export', [rows[12].id], selected)).status).toBe(400)
  expect(
    (
      await memberRequest(
        admin,
        'export',
        rows.map((row) => row.id),
        selected,
      )
    ).status,
  ).toBe(400)
  expect((await memberRequest(admin, 'export', [], { ...fields, scope: 'old' })).status).toBe(409)
  expect((await memberRequest(admin, 'export', [], { ...fields, filter: 'invalid' })).status).toBe(
    400,
  )
  expect(await data.db.select().from(audit)).toContainEqual(
    expect.objectContaining({ action: '导出成员', success: true, target: '成员 · 12 条' }),
  )
})

it('grants CSV access with read access but without account management', async () => {
  const admin = await login()
  const created = await (
    await admin.manage({ action: 'role', name: 'Exporter', permissions: 'users.export' })
  ).json()
  const role = created.roles.at(-1).id
  const address = 'exporter@example.com'
  await admin.manage({ action: 'create', name: 'Exporter', email: address, password, role })
  const exporter = await login(address)
  expect((await call('users', exporter.cookie)).status).toBe(200)
  expect((await memberRequest(exporter, 'export', [], { range: 'filtered' })).status).toBe(200)
  expect((await memberRequest(exporter, 'bulkDisable', ['someone'])).status).toBe(403)
  await admin.manage({ action: 'role', id: role, name: 'Exporter', permissions: 'users.read' })
  expect((await memberRequest(exporter, 'export', [], { range: 'filtered' })).status).toBe(409)
})

async function delegated(permission: string) {
  const admin = await login()
  const created = await (
    await admin.manage({ action: 'role', name: 'Delegate', permissions: permission })
  ).json()
  const role = created.roles.at(-1).id
  const address = 'delegate@example.com'
  await admin.manage({ action: 'create', name: 'Delegate', email: address, password, role })
  const client = await login(address)
  return { admin, client, role, adminId: created.actor.id }
}

it('separates creation from role assignment and restricts delegated accounts to read-only by default', async () => {
  const { client, adminId } = await delegated('users.create')
  const fields = { action: 'create', email: 'new@example.com', name: 'New', password }
  expect((await client.manage({ ...fields, role: 'admin' })).status).toBe(403)
  const created = await client.manage(fields)
  expect(created.status).toBe(200)
  expect((await created.json()).users).toContainEqual(
    expect.objectContaining({ email: fields.email, roleId: 'user' }),
  )
  expect((await client.manage({ action: 'assign', id: adminId, role: 'user' })).status).toBe(403)
})

it('checks status grants independently and rejects a whole batch containing a protected target', async () => {
  const { client, adminId, admin } = await delegated('users.disable')
  const id = randomUUID()
  await data.db.insert(user).values({ id, name: 'A', email: 'a@example.com' })
  expect((await memberRequest(client, 'bulkDisable', [id, adminId])).status).toBe(403)
  expect((await client.manage({ action: 'disable', id: adminId })).status).toBe(403)
  expect((await client.manage({ action: 'disable', id })).status).toBe(200)
  expect((await memberRequest(client, 'bulkEnable', [id])).status).toBe(403)
  expect((await client.manage({ action: 'enable', id })).status).toBe(403)
  expect((await admin.manage({ action: 'enable', id })).status).toBe(200)
  expect((await memberRequest(client, 'bulkDisable', [id])).status).toBe(200)
})

it('limits delegation to owned permissions without granting role creation, renaming or self-editing', async () => {
  const { client, admin, role } = await delegated('roles.assignPermissions')
  const result = await (await admin.manage({ action: 'role', name: 'Other' })).json()
  const id = result.roles.find((row: { name: string }) => row.name === 'Other').id
  expect((await client.manage({ action: 'role', name: 'New' })).status).toBe(403)
  expect((await client.manage({ action: 'role', id: role })).status).toBe(403)
  expect((await client.manage({ action: 'role', id, name: 'New' })).status).toBe(403)
  expect((await client.manage({ action: 'role', id, permissions: 'users.create' })).status).toBe(
    403,
  )
  expect((await client.manage({ action: 'role', id, permissions: 'roles.read' })).status).toBe(200)
  expect((await call('audit', client.cookie)).status).toBe(403)
})

it('prevents assignment and password reset from targeting a more privileged account', async () => {
  const { admin, client, role, adminId } = await delegated('users.assignRole')
  const id = randomUUID()
  await data.db.insert(user).values({ id, name: 'A', email: 'a@example.com' })
  expect((await client.manage({ action: 'assign', id, role: 'admin' })).status).toBe(403)
  expect((await client.manage({ action: 'assign', id: adminId, role: 'user' })).status).toBe(403)
  expect((await client.manage({ action: 'assign', id, role })).status).toBe(200)
  await admin.manage({
    action: 'role',
    id: role,
    name: 'Delegate',
    permissions: 'users.resetPassword',
  })
  const fresh = await login('delegate@example.com')
  expect(
    (await fresh.manage({ action: 'reset', id: adminId, password: randomUUID() })).status,
  ).toBe(403)
})

it('preserves existing grants when a role editor only changes the name', async () => {
  const { client, admin } = await delegated('roles.edit')
  const result = await (
    await admin.manage({ action: 'role', name: 'Other', permissions: 'roles.read' })
  ).json()
  const id = result.roles.find((row: { name: string }) => row.name === 'Other').id
  expect(
    (await client.manage({ action: 'role', id, name: 'Updated', permissions: 'roles.edit' }))
      .status,
  ).toBe(403)
  expect((await client.manage({ action: 'role', id, name: 'Updated' })).status).toBe(200)
  const listing = await (await call('roles?q=Updated', client.cookie)).json()
  expect(listing.rows).toMatchObject([{ id, permissions: ['roles.read'] }])
})

it('permits audit access independently of user and role lists', async () => {
  const { client } = await delegated('audit.read')
  expect((await call('audit', client.cookie)).status).toBe(200)
  expect((await call('users', client.cookie)).status).toBe(403)
  expect((await call('roles', client.cookie)).status).toBe(403)
})

it('validates posted fields even without a browser and never echoes credentials', async () => {
  const admin = await login()
  const invalid = await admin.manage({
    action: 'create',
    name: '   ',
    email: 'bad',
    password: 'sensitive',
  })
  expect(invalid.status).toBe(400)
  const result = await invalid.json()
  expect(result.fields).toEqual({
    name: '请输入姓名',
    email: '请输入有效的邮箱地址',
    password: '密码至少 12 个字符',
  })
  expect(JSON.stringify(result)).not.toContain('sensitive')
  expect(await data.db.select().from(user)).toHaveLength(1)
  const taken = await admin.manage({ action: 'create', name: 'Other', email, password })
  expect(await taken.json()).toMatchObject({ fields: { email: '该邮箱已被使用' } })
  const duplicate = await admin.manage({ action: 'role', name: ' 管理员 ' })
  expect(await duplicate.json()).toMatchObject({ fields: { name: '角色名称已存在' } })
  const profile = await admin.manage({
    action: 'profile',
    name: 'Test',
    avatar: 'unknown',
    title: 'x'.repeat(121),
  })
  expect(await profile.json()).toMatchObject({
    fields: { avatar: '请选择预设头像', title: '简介最多 120 个字符' },
  })
  const next = randomUUID()
  for (const confirmPassword of ['', password]) {
    const response = await call('password', admin.cookie, {
      scope: admin.scope,
      currentPassword: password,
      password: next,
      confirmPassword,
    })
    expect(response.status).toBe(400)
    const body = await response.json()
    expect(body.fields.confirmPassword).toBeTruthy()
    expect(JSON.stringify(body)).not.toContain(next)
  }
  const missing = await call('password', admin.cookie, {
    scope: admin.scope,
    currentPassword: password,
    password: next,
  })
  expect(await missing.json()).toMatchObject({ fields: { confirmPassword: '请再次输入新密码' } })
  await login()
})

it('counts successful logins by Beijing day, deduplicates across dates and compares equal windows', async () => {
  const admin = await login()
  const { actor } = await (await call('workspace', admin.cookie)).json()
  const now = Date.parse('2025-01-04T11:00:00+08:00')
  const first = Date.parse('2024-12-29T00:00:00+08:00')
  const week = 7 * 86400000
  const query = new URLSearchParams({ days: '7' })
  const empty = await activityReport(data, actor, query, now)
  expect(empty.recent).toEqual([])
  expect(empty.rows).toHaveLength(7)
  expect(
    empty.rows.every((row) => row.logins === 0 && row.accounts === 0 && row.events === 0),
  ).toBe(true)
  const event = (time: number, actorId: string, action = '登录', success = true) => ({
    time,
    actorId,
    actor: actorId,
    action,
    success,
    target: 'private target',
  })
  await data.db
    .insert(audit)
    .values([
      event(first - week - 1, 'outside'),
      event(first - week, 'a'),
      event(now - week, 'a'),
      event(now - week + 1, 'late'),
      event(first - 1, 'previous'),
      event(first, 'a'),
      event(first + 86400000 - 1, 'a'),
      event(first + 86400000, 'a'),
      event(now - 1, 'b'),
      event(now, 'a', '登录', false),
      event(now, 'c', '修改密码'),
      event(now + 1, 'future'),
    ])
  const report = await activityReport(data, actor, query, now)
  expect(report.current).toEqual({ logins: 4, accounts: 2 })
  expect(report.previous).toEqual({ logins: 2, accounts: 1 })
  expect(report.rows[0]).toEqual({ date: '2024-12-29', logins: 2, accounts: 1, events: 2 })
  expect(report.rows[1]).toEqual({ date: '2024-12-30', logins: 1, accounts: 1, events: 1 })
  expect(report.rows[6]).toEqual({ date: '2025-01-04', logins: 1, accounts: 1, events: 3 })
  expect(report.recent.map((row) => row.actor)).toEqual(['c', 'a', 'b', 'a', 'a'])
  expect(JSON.stringify(report)).not.toContain('private target')
})

it('limits activity to audit readers and validates period and session scope', async () => {
  expect((await call('activity')).status).toBe(401)
  const { admin, client } = await delegated('audit.read')
  for (const query of ['days=1', 'days=30&days=7', 'days=7.5', 'days=']) {
    expect((await call('activity?' + query, admin.cookie)).status).toBe(400)
  }
  for (const days of [7, 14, 30]) {
    const response = await call('activity?days=' + days, client.cookie)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toContain('no-store')
    const report = await response.json()
    expect(report.rows).toHaveLength(days)
    expect(report.current).toEqual({ logins: 2, accounts: 2 })
    expect(report.rows.reduce((n: number, row: { events: number }) => n + row.events, 0)).toBe(
      (await (await call('audit', admin.cookie)).json()).total,
    )
  }
  const stale = new Request(origin + '/api/activity', {
    headers: { cookie: client.cookie, 'x-workspace-scope': 'stale' },
  })
  expect((await handleApi(data, stale)).status).toBe(409)
  const { actor } = await (await call('workspace', client.cookie)).json()
  await admin.manage({
    action: 'role',
    id: actor.role.id,
    name: 'Delegate',
    permissions: 'users.read',
  })
  const denied = await call('activity', client.cookie)
  expect(denied.status).toBe(403)
  expect(await denied.json()).toEqual({ error: '没有执行此操作的权限' })
})

it('serves ordered enabled choices and enforces dictionary keys and deletion rules', async () => {
  const admin = await login()
  const type = { action: 'dictionary', name: '状态', code: 'status', enabled: 'on' }
  expect((await admin.manage(type)).status).toBe(200)
  expect((await admin.manage(type)).status).toBe(400)
  const option = {
    action: 'option',
    dictionary: 'status',
    label: '正常',
    value: 'active',
    enabled: 'on',
    position: '2',
  }
  expect((await admin.manage(option)).status).toBe(200)
  expect((await admin.manage(option)).status).toBe(400)
  expect(
    (await admin.manage({ ...option, value: 'new', label: '新增', position: '1' })).status,
  ).toBe(200)
  expect((await admin.manage({ action: 'deleteDictionary', id: 'status' })).status).toBe(400)
  const choices = async () => (await call('options?code=status', admin.cookie)).json()
  expect(await choices()).toEqual([
    { label: '新增', value: 'new' },
    { label: '正常', value: 'active' },
  ])
  expect(
    (await admin.manage({ action: 'dictionary', code: 'status', name: '状态', id: 'status' }))
      .status,
  ).toBe(200)
  expect(await choices()).toEqual([])
})

it('enforces business switches on the server and preserves history', async () => {
  const admin = await login()
  const toggle = { action: 'setting', id: 'users.create', enabled: 'false' }
  expect((await admin.manage({ ...toggle, id: 'roles.edit' })).status).toBe(400)
  expect((await admin.manage(toggle)).status).toBe(200)
  expect(
    (await admin.manage({ action: 'create', name: 'A', email: 'a@example.com', password })).status,
  ).toBe(403)
  expect((await admin.manage({ ...toggle, id: 'users.export' })).status).toBe(200)
  expect(
    (await call('export', admin.cookie, { scope: admin.scope, range: 'filtered' })).status,
  ).toBe(403)
  expect((await admin.manage({ ...toggle, enabled: 'true' })).status).toBe(200)
  const result = await (await call('settings', admin.cookie)).json()
  expect(result.flags).toEqual({ 'users.create': true, 'users.export': false })
  expect(result.history).toMatchObject([
    { key: 'users.create', enabled: true },
    { key: 'users.export', enabled: false },
    { key: 'users.create', enabled: false },
  ])
})

it('isolates role announcements, withdrawals and first read receipts by account', async () => {
  const admin = await login()
  const address = 'reader@example.com'
  await admin.manage({ action: 'create', name: 'A', email: address, password })
  const reader = await login(address)
  for (const endpoint of ['settings', 'dictionaries'])
    expect((await call(endpoint, reader.cookie)).status).toBe(403)
  for (const action of [
    'dictionary',
    'option',
    'deleteDictionary',
    'deleteOption',
    'setting',
    'publish',
    'withdraw',
  ])
    expect((await reader.manage({ action, id: 'status' })).status).toBe(403)
  const post = { action: 'publish', title: '系统维护', body: '请保存工作', category: 'info' }
  const list = async (cookie: string) => (await (await call('notices', cookie)).json()).notices
  expect((await admin.manage(post)).status).toBe(400)
  expect((await admin.manage({ ...post, audience: 'missing' })).status).toBe(400)
  expect((await admin.manage({ ...post, audience: 'admin' })).status).toBe(200)
  const [hidden] = await list(admin.cookie)
  expect(await list(reader.cookie)).toEqual([])
  expect((await reader.manage({ action: 'readNotice', id: hidden.id })).status).toBe(403)
  expect((await admin.manage({ ...post, audience: '*' })).status).toBe(200)
  const [notice] = await list(reader.cookie)
  expect(notice).toMatchObject({ readAt: null, category: '通知' })
  const read = { action: 'readNotice', id: notice.id }
  expect((await reader.manage(read)).status).toBe(200)
  const [seen] = await list(reader.cookie)
  expect(seen.readAt).toBeGreaterThan(0)
  await reader.manage(read)
  expect(await list(reader.cookie)).toEqual([seen])
  expect((await list(admin.cookie))[0].readAt).toBeNull()
  expect((await admin.manage({ action: 'withdraw', id: notice.id })).status).toBe(200)
  expect(await list(reader.cookie)).toEqual([])
  expect((await reader.manage(read)).status).toBe(403)
})

function sendFile(actor: Awaited<ReturnType<typeof login>>, file: File, avatar = false) {
  const body = new FormData()
  body.set('scope', actor.scope)
  body.set('action', avatar ? 'profile' : 'uploadFile')
  body.set(avatar ? 'photo' : 'file', file)
  if (avatar) {
    body.set('avatar', 'uploaded')
    body.set('name', 'Reader')
  }
  return handleApi(
    data,
    new Request(origin + '/api/manage', {
      method: 'POST',
      headers: { origin, cookie: actor.cookie },
      body,
    }),
  )
}

it('keeps uploaded files private, serves text safely and checks deletion scope', async () => {
  const admin = await login()
  const wrongExtension = new File(['hello'], 'test.html', { type: 'text/plain' })
  expect((await sendFile(admin, wrongExtension)).status).toBe(400)
  const text = new File(['<script>test</script>'], '说明.txt', { type: 'text/plain' })
  expect((await sendFile(admin, text)).status).toBe(200)
  const [file] = await (await call('files', admin.cookie)).json()
  expect(file.name).toBe('说明.txt')
  expect(file.content).toBeUndefined()
  const path = 'file?id=' + file.id
  expect((await call(path)).status).toBe(401)
  const preview = await call(path, admin.cookie)
  expect(preview.headers.get('content-type')).toContain('text/plain')
  expect(await preview.text()).toBe(await text.text())
  const download = await call(path + '&download=1', admin.cookie)
  expect(download.headers.get('content-disposition')).toContain('attachment')
  expect(await download.text()).toBe(await text.text())
  const address = 'files@example.com'
  await admin.manage({ action: 'create', name: 'Reader', email: address, password })
  const reader = await login(address)
  expect((await call(path, reader.cookie)).status).toBe(403)
  expect((await sendFile(reader, text)).status).toBe(403)
  const body = new URLSearchParams({ scope: admin.scope, action: 'role', name: '文件用户' })
  for (const grant of ['files.upload', 'files.delete']) body.append('permissions', grant)
  const saved = await handleApi(
    data,
    new Request(origin + '/api/manage', {
      method: 'POST',
      headers: { cookie: admin.cookie, origin },
      body,
    }),
  )
  const workspace = await saved.json()
  const role = workspace.roles.find((r: { name: string }) => r.name === '文件用户')
  const target = workspace.users.find((u: { email: string }) => u.email === address)
  await admin.manage({ action: 'assign', id: target.id, role: role.id })
  const limited = await login(address)
  expect(await (await call('files', limited.cookie)).json()).toEqual([])
  expect((await call(path + '&download=1', limited.cookie)).status).toBe(404)
  const remove = { action: 'deleteFile', id: file.id }
  expect((await limited.manage(remove)).status).toBe(404)
  expect((await sendFile(limited, text)).status).toBe(200)
  expect(await (await call('files', admin.cookie)).json()).toHaveLength(2)
  expect((await admin.manage(remove)).status).toBe(200)
  expect((await call(path, admin.cookie)).status).toBe(404)
})

it('validates and replaces personal avatars separately from file permissions', async () => {
  const admin = await login()
  const address = 'avatar@example.com'
  await admin.manage({ action: 'create', name: 'Reader', email: address, password })
  const reader = await login(address)
  const bogus = new File(['fake'], 'test.png', { type: 'image/png' })
  expect((await sendFile(reader, bogus, true)).status).toBe(400)
  expect((await sendFile(admin, bogus)).status).toBe(400)
  const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })
  expect((await sendFile(reader, huge, true)).status).toBe(413)
  const bytes = await sharp({ create: { width: 400, height: 100, channels: 3, background: 'red' } })
    .png()
    .toBuffer()
  const photo = new File([new Uint8Array(bytes)], 'photo.png', { type: 'image/png' })
  const result = await sendFile(reader, photo, true)
  expect(result.status).toBe(200)
  const { actor } = await result.json()
  const id = actor.image.slice(7)
  const path = 'avatar?id=' + id
  expect((await call(path)).status).toBe(401)
  expect((await call('file?id=' + id, admin.cookie)).status).toBe(404)
  expect(await (await call('files', admin.cookie)).json()).toEqual([])
  const image = await call(path, admin.cookie)
  expect(await sharp(await image.arrayBuffer()).metadata()).toMatchObject({
    width: 256,
    height: 256,
    format: 'webp',
  })
  const profile = { action: 'profile', name: 'Reader', avatar: 'uploaded' }
  expect((await reader.manage(profile)).status).toBe(200)
  expect((await admin.manage(profile)).status).toBe(400)
  expect((await reader.manage({ ...profile, avatar: 'cat' })).status).toBe(200)
  expect((await call(path, reader.cookie)).status).toBe(404)
})

it('persists registered menus, rejects stale edits and keeps navigation separate from access', async () => {
  const admin = await login()
  const read = async (cookie: string): Promise<MenuConfig> =>
    (await (await call('workspace', cookie)).json()).menu
  const layout = defaultLayout()
  expect(await read(admin.cookie)).toEqual({ revision: 0, layout })
  const fields = () => ({ action: 'menu', layout: JSON.stringify(layout), revision: '0' })
  const roles = layout.items.find((item) => item.page === 'roles')!
  roles.group = randomUUID()
  expect((await admin.manage(fields())).status).toBe(400)
  layout.groups.push({ id: roles.group, name: '系统' })
  roles.icon = 'invalid'
  expect((await admin.manage(fields())).status).toBe(400)
  roles.icon = 'i-lucide-house'
  roles.label = '角色配置'
  const entry = layout.items.find((item) => item.page === 'menus')!
  entry.visible = false
  expect((await admin.manage(fields())).status).toBe(400)
  entry.visible = true
  layout.items.find((item) => item.page === 'members')!.visible = false
  layout.items.reverse()
  expect((await admin.manage(fields())).status).toBe(200)
  expect((await admin.manage(fields())).status).toBe(412)
  expect(await read(admin.cookie)).toEqual({ revision: 1, layout })
  const address = 'reader@example.com'
  await admin.manage({ action: 'create', email: address, name: 'Reader', password, role: 'user' })
  const reader = await login(address)
  const filtered = await read(reader.cookie)
  expect(filtered.layout.groups).toEqual([])
  expect(filtered.layout.items.map((i) => i.page)).toEqual(['notices', 'members', 'overview'])
  expect((await call('users', reader.cookie)).status).toBe(200)
  expect((await reader.manage({ ...fields(), revision: '1' })).status).toBe(403)
  const viewerRole = await (
    await admin.manage({ action: 'role', name: '查看菜单', permissions: 'menus.read' })
  ).json()
  await admin.manage({
    action: 'create',
    email: 'viewer@example.com',
    name: 'Viewer',
    password,
    role: viewerRole.roles.at(-1).id,
  })
  const viewer = await login('viewer@example.com')
  expect(await read(viewer.cookie)).toEqual({ revision: 1, layout })
  expect((await viewer.manage({ ...fields(), revision: '1' })).status).toBe(403)
  expect((await call('users', viewer.cookie)).status).toBe(403)
  expect(
    (await admin.manage({ ...fields(), revision: '1', layout: JSON.stringify(defaultLayout()) }))
      .status,
  ).toBe(200)
  expect(await read(admin.cookie)).toEqual({ revision: 2, layout: defaultLayout() })
})
