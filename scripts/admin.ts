import { randomBytes } from 'node:crypto'
import { initializeAdmin, openDatabase } from '../src/server/database.ts'

const email = process.argv[2]?.trim()
if (!email) throw new Error('用法：pnpm admin:init 管理员邮箱')
const database = await openDatabase(
  process.env.SESSION_SECRET ?? '',
  process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  process.env.DATABASE_PATH,
)
try {
  const password = process.env.ADMIN_PASSWORD || randomBytes(20).toString('base64url')
  await initializeAdmin(database, email, password)
  console.log('已创建管理员', email)
  if (!process.env.ADMIN_PASSWORD) console.log('请立即保存登录密码，仅显示一次', password)
} finally {
  database.db.close()
}
