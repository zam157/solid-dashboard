import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { betterAuth } from 'better-auth'
import { getMigrations } from 'better-auth/db/migration'
import { admin } from 'better-auth/plugins/admin'

const migrations = [
  `CREATE TABLE dashboard_role (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    permissions TEXT NOT NULL CHECK(json_valid(permissions))
  )`,
  `CREATE TABLE dashboard_audit (
    id INTEGER PRIMARY KEY,
    time INTEGER NOT NULL,
    actor TEXT NOT NULL,
    actor_id TEXT,
    action TEXT NOT NULL,
    target TEXT NOT NULL,
    success INTEGER NOT NULL CHECK(success IN (0,1))
  );
  CREATE INDEX audit_time ON dashboard_audit(time, id);
  CREATE INDEX user_created ON user(createdAt, id)`,
]

export async function openDatabase(secret: string, url: string, path = '.data/dashboard.sqlite') {
  if (secret.length < 32) throw new Error('SESSION_SECRET 至少需要 32 个字符')
  if (path !== ':memory:') mkdirSync(dirname(resolve(path)), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON')
    const origin = new URL(url).origin
    const auth = betterAuth({
      database: db,
      baseURL: origin,
      secret,
      emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: 12 },
      user: { additionalFields: { title: { type: 'string', required: false, input: false } } },
      session: { expiresIn: 60 * 60 * 24 * 7, disableSessionRefresh: true },
      plugins: [admin()],
      rateLimit: { enabled: true, storage: 'database' },
    })
    const version = Number(db.prepare('PRAGMA user_version').get()?.user_version)
    if (version > migrations.length) throw new Error('数据库版本比应用新')
    const plan = await getMigrations(auth.options)
    await plan.runMigrations()

    db.exec('BEGIN IMMEDIATE')
    for (const migration of migrations.slice(version)) db.exec(migration)
    db.exec('PRAGMA user_version = ' + migrations.length + '; COMMIT')
    return { auth, db, origin }
  } catch (error) {
    db.close()
    throw error
  }
}

export type Database = Awaited<ReturnType<typeof openDatabase>>

export async function initializeAdmin({ auth, db }: Database, email: string, password: string) {
  if (db.prepare('SELECT 1 FROM user LIMIT 1').get()) throw new Error('已有账号，不能重复初始化')
  if (password.length < 12 || password.length > 128) throw new Error('密码须为 12 至 128 个字符')
  await auth.api.createUser({ body: { email, password, name: '管理员', role: 'admin' } })
}
