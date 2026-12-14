import { spawnSync } from 'node:child_process'
import { closeSync, openSync, unlinkSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { connect } from './connection.ts'

export async function snapshot(
  connectionString: string,
  filename: string,
  mode: 'backup' | 'restore',
) {
  const url = new URL(connectionString)
  const env = { ...process.env, PGPASSWORD: decodeURIComponent(url.password) }
  url.password = ''
  if (url.searchParams.has('password')) throw new Error('请将密码放在连接串的用户信息中')
  const db = connect(connectionString)
  try {
    if (mode === 'restore') {
      const rows = await db
        .select({ value: sql`1` })
        .from(sql`pg_tables`)
        .where(sql`schemaname in ('public', 'drizzle')`)
        .limit(1)
      if (rows.length) throw new Error('目标数据库已存在表，请指定空库')
      const result = spawnSync(
        'pg_restore',
        [
          '--single-transaction',
          '--no-owner',
          '--no-privileges',
          '--dbname',
          url.href,
          '--',
          filename,
        ],
        { env, stdio: 'inherit' },
      )
      if (result.status !== 0) throw result.error ?? new Error('恢复失败')
    } else {
      await db.execute(
        sql`select 1 from "user", account, session, dashboard_role, dashboard_audit limit 0`,
      )
      const fd = openSync(filename, 'wx', 0o600)
      try {
        const result = spawnSync(
          'pg_dump',
          ['--format=custom', '--exclude-table-data=public.session', '--dbname', url.href],
          { env, stdio: ['ignore', fd, 'inherit'] },
        )
        if (result.status !== 0) throw result.error ?? new Error('备份失败')
      } catch (error) {
        unlinkSync(filename)
        throw error
      } finally {
        closeSync(fd)
      }
    }
  } finally {
    await db.$client.end()
  }
}
