import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins/admin'
import { connect } from './connection.ts'
import * as schema from './schema.ts'

export function openDatabase(secret: string, url: string, connectionString: string | undefined) {
  if (secret.length < 32) throw new Error('SESSION_SECRET 至少需要 32 个字符')
  const origin = new URL(url).origin
  const db = connect(connectionString)
  const auth = betterAuth({
    database: drizzleAdapter(db, { provider: 'pg', schema, transaction: true }),
    baseURL: origin,
    secret,
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
    user: { additionalFields: { title: { type: 'string', required: false, input: false } } },
    session: { expiresIn: 60 * 60 * 24 * 7, disableSessionRefresh: true },
    plugins: [admin()],
    rateLimit: { enabled: true, storage: 'database' },
  })
  return { auth, db, origin, close: () => db.$client.end() }
}

export type Database = ReturnType<typeof openDatabase>

export async function initializeAdmin({ auth, db }: Database, email: string, password: string) {
  if ((await db.select({ id: schema.user.id }).from(schema.user).limit(1)).length)
    throw new Error('已有账号，不能重复初始化')
  if (password.length < 12 || password.length > 128) throw new Error('密码须为 12 至 128 个字符')
  await auth.api.createUser({ body: { email, password, name: '管理员', role: 'admin' } })
}
