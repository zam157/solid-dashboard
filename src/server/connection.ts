import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'

export function connect(connectionString = process.env.DATABASE_URL) {
  if (!connectionString || !/^postgres(ql)?:$/.test(new URL(connectionString).protocol))
    throw new Error('请配置 PostgreSQL DATABASE_URL')
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 10000 })
  pool.on('error', (error) => console.error('PostgreSQL idle connection error', error.name))
  return drizzle({ client: pool })
}
