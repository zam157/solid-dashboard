// The app's data layer: server functions ('use server') the UI calls
// directly. On the server they are plain function calls; in the browser the
// compiler turns each into a typed fetch against the /_server endpoint.
// query() caches reads per key; formAction() binds a write to a <form>, and
// the router revalidates queries after any server function call settles.
import { formAction, query } from '@solidjs/router'

import { findUser, listUsers, updateUser } from '../server/db'
import { clearSession, getSession, setSession } from '../server/session'

export const getUsers = query(async () => {
  'use server'
  return listUsers()
}, 'users')

export const getUser = query(async (id: string) => {
  'use server'
  return findUser(id) ?? null
}, 'user')

// The session read: who is signed in. The cookie write in login/logout
// rides the outgoing response (see src/server/session.ts), and because
// they are server function calls, the router refetches this query when
// they settle.
export const getCurrentUser = query(async () => {
  'use server'
  const userId = (await getSession())?.userId
  const user = userId ? findUser(userId) : undefined
  return user ? { id: userId!, ...user } : null
}, 'current-user')

export const login = formAction(async (formData: FormData) => {
  'use server'
  const id = String(formData.get('id') ?? '')
  if (!findUser(id)) throw new Error(`No user "${id}"`)
  await setSession({ userId: id })
})

export const logout = formAction(async () => {
  'use server'
  await clearSession()
})

export const renameUser = formAction(async (id: string, formData: FormData) => {
  'use server'
  const session = await getSession()
  if (!session?.userId || !findUser(session.userId)) throw new Error('请先登录演示账号')
  if (!findUser(id)) throw new Error('找不到该成员')

  const value = formData.get('name')
  const name = typeof value === 'string' ? value.trim() : ''
  if (!name || name.length > 80) throw new Error('姓名长度必须为 1 至 80 个字符')

  updateUser(id, { name })
})
