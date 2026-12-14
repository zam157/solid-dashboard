import { APIError } from 'better-auth/api'
import { downloadMembers } from './memberActions'
import { listDevices } from './profile'
import { record } from './audit'
import { RequestError } from './permissions'
import { usersPage, rolesPage, auditPage, memberNames, findMember } from './tables'
import { identify, passwordOf, update, workspace } from './db'
import type { Database } from './database'

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

function textField(form: FormData, key: string) {
  const value = form.get(key)
  if (value !== null && typeof value !== 'string') throw new RequestError('表单字段必须为文本')
  return value ?? ''
}

async function authenticate(
  data: Database,
  request: Request,
  endpoint: 'sign-in/email' | 'sign-out' | 'change-password',
  form: FormData,
) {
  const headers = new Headers(request.headers)
  headers.delete('content-length')
  headers.set('content-type', 'application/json')
  const body =
    endpoint === 'sign-in/email'
      ? {
          email: textField(form, 'email').trim(),
          password: textField(form, 'password'),
        }
      : endpoint === 'change-password'
        ? {
            currentPassword: textField(form, 'currentPassword'),
            newPassword: passwordOf(form),
            revokeOtherSessions: true,
          }
        : {}
  const response = await data.auth.handler(
    new Request(new URL('/api/auth/' + endpoint, data.origin), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    }),
  )
  if (!response.ok) {
    if (response.status === 429) throw new RequestError('尝试次数过多，请稍后再试', 429)
    throw new RequestError(
      endpoint === 'sign-in/email'
        ? '邮箱或密码错误，或账号已停用'
        : endpoint === 'change-password'
          ? '当前密码错误或新密码不符合要求'
          : '退出失败，请重试',
      400,
    )
  }
  const result =
    request.headers.get('sec-fetch-mode') === 'navigate'
      ? new Response(null, { status: 303, headers: { location: '/' } })
      : json({ ok: true })
  for (const cookie of response.headers.getSetCookie()) result.headers.append('set-cookie', cookie)
  const user: { id: string; name: string } | null =
    endpoint === 'sign-in/email' ? (await response.json()).user : null
  return { result, user }
}

export async function handleApi(data: Database, request: Request) {
  const { pathname: path, searchParams: query } = new URL(request.url)
  try {
    if (request.method === 'POST') {
      if (request.headers.get('origin') !== data.origin)
        throw new RequestError('请求来源不匹配', 403)
      const contentType = request.headers.get('content-type')?.split(';')[0]
      if (
        contentType !== 'multipart/form-data' &&
        contentType !== 'application/x-www-form-urlencoded'
      )
        return json(null, 415)
      const form = await request.formData()
      if (
        !['/api/login', '/api/logout', '/api/password', '/api/manage', '/api/export'].includes(path)
      )
        return json(null, 404)
      const actor = path === '/api/login' ? null : await identify(data, request.headers)
      const operation = path === '/api/manage' ? textField(form, 'action') : path.slice(5)
      let target = ['password', 'profile', 'revoke'].includes(operation)
        ? actor?.id
        : textField(form, 'id')
      let author: { id: string; name: string } | null = actor
      let success = false
      try {
        if (path === '/api/login' || path === '/api/logout') {
          const { result, user } = await authenticate(
            data,
            request,
            path === '/api/login' ? 'sign-in/email' : 'sign-out',
            form,
          )
          if (user) author = user
          success = true
          return result
        }
        if (!actor) return json(null, 401)
        if (form.get('scope') !== actor.scope) throw new RequestError('账号权限已变更，请刷新', 409)
        if (path === '/api/export') {
          const csv = await downloadMembers(data, actor, form)
          target = String(csv.count)
          success = true
          return csv.response
        }
        if (path === '/api/password') {
          if (form.has('confirmPassword') && form.get('confirmPassword') !== form.get('password'))
            throw new RequestError('两次输入的新密码不一致')
          const { result } = await authenticate(data, request, 'change-password', form)
          success = true
          return result
        }
        target = (await update(data, actor, request.headers, form)) ?? target
        success = true
      } finally {
        // Successful batches already wrote a separate record per member in the transaction.
        const audited = success && (operation === 'bulkDisable' || operation === 'bulkEnable')
        if (!audited && (author || path === '/api/login'))
          await record(data, author, operation, target, success)
      }
      if (request.headers.get('sec-fetch-mode') === 'navigate')
        return new Response(null, {
          status: 303,
          headers: {
            location: ['profile', 'revoke'].includes(operation)
              ? '/profile'
              : operation === 'role'
                ? '/roles'
                : '/users',
          },
        })
      const current = await identify(data, request.headers)
      return current ? json(await workspace(data, current)) : json(null, 401)
    }
    const actor = await identify(data, request.headers)
    if (path === '/api/session') return json(actor?.scope ?? null)
    if (!actor) return json(null, 401)
    const scope = request.headers.get('x-workspace-scope')
    if (scope && scope !== actor.scope) return json(null, 409)
    if (path === '/api/devices') return json(await listDevices(data, request.headers))
    if (path === '/api/workspace') return json(await workspace(data, actor))
    if (path === '/api/users') return json(await usersPage(data, actor, query))
    if (path === '/api/member-names')
      return json(await memberNames(data, actor, query.getAll('id')))
    if (path === '/api/member') return json(await findMember(data, actor, query.get('id') ?? ''))
    if (path === '/api/roles') return json(await rolesPage(data, actor, query))
    if (path === '/api/audit') return json(await auditPage(data, actor, query))
    return json(null, 404)
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status)
    if (error instanceof APIError)
      return json({ error: '操作失败，请检查邮箱是否有效或已被使用' }, 400)
    console.error('Dashboard request failed', error instanceof Error ? error.name : 'Unknown error')
    return json({ error: '服务暂时不可用，请稍后重试' }, 500)
  }
}
