import { and, eq } from 'drizzle-orm'
import { can, pagePermission, type Principal } from '../lib/access'
import { defaultLayout, validateLayout, type MenuConfig } from '../lib/menu'
import { menuConfig } from './schema'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'

export async function readMenu({ db }: Database, actor: Principal): Promise<MenuConfig> {
  const [saved] = await db.select().from(menuConfig).where(eq(menuConfig.id, 1))
  const layout = saved?.layout ?? defaultLayout()
  if (saved) {
    const defaults = defaultLayout().items
    layout.items = layout.items.filter((item) => defaults.some((d) => d.page === item.page))
    layout.items.push(...defaults.filter((d) => !layout.items.some((item) => item.page === d.page)))
  }
  if (!can(actor, 'menus.read')) {
    layout.items = layout.items.filter((item) => {
      const permission = pagePermission(item.page)
      return !permission || can(actor, permission)
    })
    layout.groups = layout.groups.filter((g) => layout.items.some((item) => item.group === g.id))
  }
  return { revision: saved?.revision ?? 0, layout }
}

export async function saveMenu({ db }: Database, actor: Principal, form: FormData) {
  requireAccess(actor, 'menus.edit')
  const raw = form.get('layout')
  const revision = form.get('revision')
  if (
    typeof raw !== 'string' ||
    raw.length > 16000 ||
    typeof revision !== 'string' ||
    !/^\d{1,9}$/.test(revision)
  )
    throw new RequestError('菜单配置无效')
  let input: unknown
  try {
    input = JSON.parse(raw)
  } catch {
    throw new RequestError('菜单格式无效')
  }
  const { layout, error } = validateLayout(input)
  if (!layout) throw new RequestError(error)
  const next = { revision: Number(revision) + 1, layout }
  const saved =
    Number(revision) === 0
      ? await db
          .insert(menuConfig)
          .values({ id: 1, ...next })
          .onConflictDoNothing()
          .returning()
      : await db
          .update(menuConfig)
          .set(next)
          .where(and(eq(menuConfig.id, 1), eq(menuConfig.revision, Number(revision))))
          .returning()
  if (!saved.length) throw new RequestError('菜单已被其他人修改，请刷新页面后重新编辑', 412)
  return '工作区菜单 · 版本 ' + next.revision
}
