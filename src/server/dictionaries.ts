import { randomUUID } from 'node:crypto'
import { and, eq, notExists } from 'drizzle-orm'
import type { Principal } from '../lib/access'
import { parseForm, schemas, FormError } from '../lib/forms'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'
import { dictionaries as types, options } from './schema'

export async function catalog({ db }: Database, actor: Principal) {
  requireAccess(actor, 'dictionaries.read')
  return {
    types: await db.select().from(types).orderBy(types.code),
    items: await db.select().from(options).orderBy(options.position, options.value),
  }
}

export function choices({ db }: Database, code: string) {
  return db
    .select({ label: options.label, value: options.value })
    .from(options)
    .innerJoin(types, eq(types.code, options.dictionary))
    .where(and(eq(types.code, code), eq(types.enabled, true), eq(options.enabled, true)))
    .orderBy(options.position, options.value)
}

export async function editCatalog(
  { db }: Database,
  actor: Principal,
  action: string,
  id: string,
  form: FormData,
) {
  requireAccess(actor, action.startsWith('delete') ? 'dictionaries.delete' : 'dictionaries.edit')
  const enabled = form.has('enabled')
  if (action === 'deleteDictionary') {
    if (id === 'notice_type') throw new RequestError('公告分类是内置字典，可停用')
    const deleted = await db
      .delete(types)
      .where(
        and(
          eq(types.code, id),
          notExists(db.select().from(options).where(eq(options.dictionary, id))),
        ),
      )
      .returning()
    if (!deleted.length) throw new RequestError('请先清空选项，或刷新字典')
    return id
  }
  if (action === 'deleteOption') {
    const [deleted] = await db.delete(options).where(eq(options.id, id)).returning()
    if (!deleted) throw new RequestError('选项不存在')
    return deleted.dictionary + ' / ' + deleted.value
  }
  if (action === 'dictionary') {
    const { code, name } = parseForm(schemas.dictionary, form)
    if (id) {
      if (
        id !== code ||
        !(await db.update(types).set({ name, enabled }).where(eq(types.code, id)).returning())
          .length
      )
        throw new RequestError('字典不存在或编码已改变')
    } else if (
      !(await db.insert(types).values({ code, name, enabled }).onConflictDoNothing().returning())
        .length
    )
      throw new FormError({ code: '字典编码已存在' })
    return code
  }
  const input = parseForm(schemas.option, form)
  if (id) {
    const result = await db
      .update(options)
      .set({ label: input.label, position: input.position, enabled })
      .where(
        and(
          eq(options.id, id),
          eq(options.dictionary, input.dictionary),
          eq(options.value, input.value),
        ),
      )
      .returning()
    if (!result.length) throw new RequestError('选项不存在或选项值已改变')
  } else {
    const [type] = await db.select().from(types).where(eq(types.code, input.dictionary))
    if (!type) throw new RequestError('字典不存在')
    const result = await db
      .insert(options)
      .values({ ...input, id: randomUUID(), enabled })
      .onConflictDoNothing()
      .returning()
    if (!result.length) throw new FormError({ value: '字典中已有相同选项值' })
  }
  return input.dictionary + ' / ' + input.value
}
