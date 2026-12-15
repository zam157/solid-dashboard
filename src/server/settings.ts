import { desc, sql } from 'drizzle-orm'
import type { Principal } from '../lib/access'
import { switches, type Flags, type Switch, type Settings } from '../lib/system'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'
import { settingChanges as changes } from './schema'

export async function flags({ db }: Pick<Database, 'db'>): Promise<Flags> {
  const values: Flags = { 'users.create': true, 'users.export': true }
  const rows = await db
    .selectDistinctOn([changes.key], { key: changes.key, enabled: changes.enabled })
    .from(changes)
    .orderBy(changes.key, desc(changes.id))
  for (const row of rows)
    if (Object.hasOwn(switches, row.key)) values[row.key as Switch] = row.enabled
  return values
}

export async function settings(data: Database, actor: Principal): Promise<Settings> {
  requireAccess(actor, 'settings.read')
  const history = await data.db
    .select({
      id: changes.id,
      key: changes.key,
      actor: changes.actor,
      time: changes.time,
      enabled: changes.enabled,
    })
    .from(changes)
    .orderBy(desc(changes.id))
    .limit(100)
  return {
    flags: await flags(data),
    history: history.map((row) => ({ ...row, key: row.key as Switch })),
  }
}

export async function changeSetting(
  { db }: Database,
  actor: Principal,
  key: string,
  form: FormData,
) {
  requireAccess(actor, 'settings.edit')
  const value = form.get('enabled')
  if (!Object.hasOwn(switches, key) || (value !== 'true' && value !== 'false'))
    throw new RequestError('参数或值无效')
  const enabled = value === 'true'
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${key}))`)
    const [last] = await tx
      .select()
      .from(changes)
      .where(sql`${changes.key} = ${key}`)
      .orderBy(desc(changes.id))
      .limit(1)
    if ((last?.enabled ?? true) === enabled) throw new RequestError('参数已变更，请刷新')
    await tx
      .insert(changes)
      .values({ key, enabled, actor: actor.name, actorId: actor.id, time: Date.now() })
  })
  return switches[key as Switch] + (enabled ? ' · 已开启' : ' · 已关闭')
}
