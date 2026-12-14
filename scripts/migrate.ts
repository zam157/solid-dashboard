import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { connect } from '../src/server/connection.ts'

const db = connect()
try {
  await migrate(db, { migrationsFolder: 'drizzle' })
  console.log('数据库迁移完成')
} finally {
  await db.$client.end()
}
