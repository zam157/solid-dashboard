import { and, count, countDistinct, desc, eq, gte, lt, sql } from 'drizzle-orm'
import { periods, type ActivityReport } from '../lib/activity'
import type { Principal } from '../lib/access'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'
import { audit } from './schema'
import { loginAction } from './audit'

const day = 86400000
const offset = 8 * 3600000

export async function activityReport(
  data: Database,
  actor: Principal,
  query: URLSearchParams,
  asOf = Date.now(),
): Promise<ActivityReport> {
  requireAccess(actor, 'audit.read')
  const requested = query.get('days') ?? '30'
  const days = periods.find((value) => String(value) === requested)
  if (!days || query.getAll('days').length > 1) throw new RequestError('请选择近 7、14 或 30 天')
  const today = Math.floor((asOf + offset) / day) * day - offset
  const start = today - (days - 1) * day
  const duration = days * day
  // Compare equal elapsed time, including only the same portion of the previous final day.
  const range = (shift: number) =>
    and(gte(audit.time, start - shift), lt(audit.time, asOf + 1 - shift))
  const login = and(eq(audit.action, loginAction), eq(audit.success, true))
  return data.db.transaction(
    async (tx) => {
      const totals = async (shift: number) => {
        const [result] = await tx
          .select({ logins: count(), accounts: countDistinct(audit.actorId) })
          .from(audit)
          .where(and(range(shift), login))
        return result
      }
      const current = await totals(0)
      const previous = await totals(duration)
      const date = sql<string>`to_char(to_timestamp(${audit.time} / 1000.0) at time zone 'Asia/Shanghai','YYYY-MM-DD')`
      const daily = await tx
        .select({
          date,
          events: count(),
          logins: sql`count(*) filter (where ${login})`.mapWith(Number),
          accounts: sql`count(distinct ${audit.actorId}) filter (where ${login})`.mapWith(Number),
        })
        .from(audit)
        .where(range(0))
        .groupBy(date)
      const byDate = new Map(daily.map((row) => [row.date, row]))
      const rows = Array.from({ length: days }, (_, i) => {
        const key = new Date(start + offset + i * day).toISOString().slice(0, 10)
        return byDate.get(key) ?? { date: key, logins: 0, accounts: 0, events: 0 }
      })
      const recent = await tx
        .select({
          id: audit.id,
          time: audit.time,
          actor: audit.actor,
          action: audit.action,
          success: audit.success,
        })
        .from(audit)
        .where(range(0))
        .orderBy(desc(audit.time), desc(audit.id))
        .limit(5)
      return { days, asOf, current, previous, rows, recent }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  )
}
