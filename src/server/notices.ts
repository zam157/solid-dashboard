import { randomUUID } from 'node:crypto'
import { and, desc, eq, or, sql } from 'drizzle-orm'
import { builtins, can, type Principal } from '../lib/access'
import { parseForm, schemas } from '../lib/forms'
import type { Bulletin } from '../lib/system'
import type { Database } from './database'
import { choices } from './dictionaries'
import { RequestError, requireAccess } from './permissions'
import { notices as n, receipts, roles } from './schema'

function recipient(actor: Principal) {
  return sql<boolean>`not ${n.withdrawn} and (cardinality(${n.audience})=0 or ${actor.role.id} = any(${n.audience}))`
}
async function audiences({ db }: Database) {
  return [
    ...builtins.map(({ id, name }) => ({ id, name })),
    ...(await db.select({ id: roles.id, name: roles.name }).from(roles).orderBy(roles.name)),
  ]
}
export async function bulletin(data: Database, actor: Principal): Promise<Bulletin> {
  const publish = can(actor, 'notices.publish')
  const own = eq(n.authorId, actor.id)
  const notices = await data.db
    .select({
      id: n.id,
      title: n.title,
      body: n.body,
      category: n.category,
      time: n.time,
      author: n.author,
      readAt: receipts.readAt,
      audienceNames: n.audienceNames,
      withdrawn: n.withdrawn,
      recipient: recipient(actor),
      own: sql<boolean>`${own}`,
    })
    .from(n)
    .leftJoin(receipts, and(eq(receipts.noticeId, n.id), eq(receipts.userId, actor.id)))
    .where(or(recipient(actor), publish ? own : undefined))
    .orderBy(desc(n.time))
  return {
    notices,
    roles: publish ? await audiences(data) : [],
    categories: publish ? await choices(data, 'notice_type') : [],
  }
}

export async function editNotice(
  data: Database,
  actor: Principal,
  action: string,
  id: string,
  form: FormData,
) {
  const { db } = data
  if (action === 'readNotice') {
    await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ id: n.id })
        .from(n)
        .where(and(eq(n.id, id), recipient(actor)))
        .for('share')
      if (!row) throw new RequestError('公告不可访问', 403)
      await tx
        .insert(receipts)
        .values({ noticeId: id, userId: actor.id, readAt: Date.now() })
        .onConflictDoNothing()
    })
    return id
  }
  requireAccess(actor, 'notices.publish')
  if (action === 'withdraw') {
    const result = await db
      .update(n)
      .set({ withdrawn: true })
      .where(and(eq(n.id, id), eq(n.authorId, actor.id), eq(n.withdrawn, false)))
      .returning({ id: n.id })
    if (!result.length) throw new RequestError('只能撤回本人已发布的公告', 403)
    return id
  }
  const content = parseForm(schemas.publish, form)
  const selected = new Set(form.getAll('audience'))
  const all = selected.has('*')
  if (!selected.size || (all && selected.size > 1))
    throw new RequestError('请选择全部成员或指定角色')
  const targets = all ? [] : (await audiences(data)).filter((role) => selected.has(role.id))
  if (!all && targets.length !== selected.size) throw new RequestError('角色已变化，请刷新')
  const value = form.get('category')
  const category = value
    ? (await choices(data, 'notice_type')).find((c) => c.value === value)?.label
    : null
  if (value && !category) throw new RequestError('分类已停用或不存在')
  const noticeId = randomUUID()
  await db.insert(n).values({
    ...content,
    id: noticeId,
    category,
    author: actor.name,
    authorId: actor.id,
    time: Date.now(),
    audience: targets.map((r) => r.id),
    audienceNames: targets.map((r) => r.name),
  })
  return noticeId
}
