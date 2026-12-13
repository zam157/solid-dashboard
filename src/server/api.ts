import { APIError } from 'better-auth/api'
import { can } from '../lib/access'
import { identify, listUsers, passwordOf, RequestError, update, workspace } from './db'
import type { Database } from './database'

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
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
          email: String(form.get('email') ?? '').trim(),
          password: String(form.get('password') ?? ''),
        }
      : endpoint === 'change-password'
        ? {
            currentPassword: String(form.get('currentPassword') ?? ''),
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
  return result
}

export async function handleApi(data: Database, request: Request) {
  const path = new URL(request.url).pathname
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
      if (path === '/api/login' || path === '/api/logout')
        return await authenticate(
          data,
          request,
          path === '/api/login' ? 'sign-in/email' : 'sign-out',
          form,
        )
      if (path !== '/api/manage' && path !== '/api/password') return json(null, 404)
      const actor = await identify(data, request.headers)
      if (!actor) return json(null, 401)
      if (form.get('scope') !== actor.scope) throw new RequestError('账号权限已变更，请刷新', 409)
      if (path === '/api/password')
        return await authenticate(data, request, 'change-password', form)
      await update(data, actor, request.headers, form)
      if (request.headers.get('sec-fetch-mode') === 'navigate')
        return new Response(null, {
          status: 303,
          headers: { location: form.get('action') === 'role' ? '/roles' : '/users' },
        })
      const current = await identify(data, request.headers)
      return current ? json(workspace(data, current)) : json(null, 401)
    }
    const actor = await identify(data, request.headers)
    if (path === '/api/session') return json(actor?.scope ?? null)
    if (!actor) return json(null, 401)
    if (path === '/api/users') return json(listUsers(data, actor))
    if (path === '/api/roles')
      return can(actor, 'roles.read') ? json(workspace(data, actor).roles) : json(null, 403)
    return json(null, 404)
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status)
    if (error instanceof APIError)
      return json({ error: '操作失败，请检查邮箱是否有效或已被使用' }, 400)
    console.error('Dashboard request failed', error instanceof Error ? error.name : 'Unknown error')
    return json({ error: '服务暂时不可用，请稍后重试' }, 500)
  }
}
