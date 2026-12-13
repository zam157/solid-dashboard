import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { handleApi } from './api'
import { initializeAdmin, openDatabase, type Database } from './database'

const origin = 'http://localhost:3000'
const secret = randomUUID()
const password = randomUUID()
const email = 'admin@example.com'
let data: Database
let directory: string
let path: string

beforeEach(async () => {
  directory = mkdtempSync(join(tmpdir(), 'dashboard-'))
  path = join(directory, 'test.sqlite')
  data = await openDatabase(secret, origin, path)
  await initializeAdmin(data, email, password)
})
afterEach(() => {
  data.db.close()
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
  data.db.close()
  data = await openDatabase(secret, origin, path)
  await expect(initializeAdmin(data, email, password)).rejects.toThrow('已有账号')
  expect(await (await call('session', admin.cookie)).json()).toBe(admin.scope)
  expect((await call('logout', admin.cookie, {})).status).toBe(200)
  expect((await call('users', admin.cookie)).status).toBe(401)
})

it('denies anonymous, tampered, expired and cross-origin requests', async () => {
  expect((await call('users')).status).toBe(401)
  expect((await call('manage', '', { action: 'create' })).status).toBe(401)
  expect((await call('login', '', { email, password }, 'https://example.net')).status).toBe(403)
  const admin = await login()
  expect((await call('users', admin.cookie + 'x')).status).toBe(401)
  data.db.exec('UPDATE session SET expiresAt=0')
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
  expect(enabled.find((member: { id: string }) => member.id === id).disabled).toBe(false)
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
  expect((await editor.manage({ action: 'edit', id, name: 'Edited' })).status).toBe(200)
  expect((await editor.manage({ action: 'edit', id, name: 'Edited', role: 'admin' })).status).toBe(
    403,
  )
  expect((await editor.manage({ action: 'role', name: 'Admin' })).status).toBe(403)
  expect((await admin.manage({ action: 'role', id: role, name: 'Viewer' })).status).toBe(200)
  expect((await call('users', editor.cookie)).status).toBe(403)
  expect((await editor.manage({ action: 'edit', id, name: 'Stale' })).status).toBe(409)
})

it('requires the current password and rotates the session after a password change', async () => {
  const admin = await login()
  const changed = randomUUID()
  const fields = { scope: admin.scope, currentPassword: 'not-the-password', password: changed }
  expect((await call('password', admin.cookie, fields)).ok).toBe(false)
  const response = await call('password', admin.cookie, { ...fields, currentPassword: password })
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
  expect(Object.keys(users[0]).sort()).toEqual([
    'disabled',
    'email',
    'id',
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
  expect((await result.json()).roles.at(-1).permissions).toEqual([])
})
