import { flags } from './settings'
import { inArray } from 'drizzle-orm'
import { canChangeStatus, type Principal } from '../lib/access'
import type { Database } from './database'
import { RequestError, requireAccess } from './permissions'
import { audit, session, user } from './schema'
import { exportMembers } from './tables'

function selected(form: FormData) {
  const ids = form.getAll('memberId')
  if (!ids.length || ids.length > 10 || new Set(ids).size !== ids.length)
    throw new RequestError('请选择当前页的 1 至 10 名成员')
  return ids.map((id) => {
    if (typeof id !== 'string' || !id || id.length > 80) throw new RequestError('成员编号无效')
    return id
  })
}

export async function changeMemberStatus(
  data: Database,
  actor: Principal,
  form: FormData,
  disable: boolean,
  single?: string,
) {
  requireAccess(actor, disable ? 'users.disable' : 'users.enable')
  const ids = single ? [single] : selected(form)
  if (ids.includes(actor.id)) throw new RequestError('不能对当前账号执行此操作')
  await data.db.transaction(async (tx) => {
    // Lock the operator too. A different active administrator must remain after every batch.
    const rows = await tx
      .select({ id: user.id, name: user.name, role: user.role, banned: user.banned })
      .from(user)
      .where(inArray(user.id, [actor.id, ...ids]))
      .orderBy(user.id)
      .for('update')
    const operator = rows.find((row) => row.id === actor.id)
    if (!operator || operator.banned || operator.role !== actor.role.id)
      throw new RequestError('账号权限已变更', 403)
    const targets = rows.filter((row) => row.id !== actor.id)
    if (targets.some((row) => !canChangeStatus(actor, { id: row.id, roleId: row.role }, disable)))
      throw new RequestError('没有操作该成员的权限', 403)
    if (targets.length !== ids.length || targets.some((row) => row.banned === disable))
      throw new RequestError('所选成员或状态已变化，请刷新后重新选择')
    await tx
      .update(user)
      .set({ banned: disable, banReason: null, banExpires: null, updatedAt: new Date() })
      .where(inArray(user.id, ids))
    if (disable) await tx.delete(session).where(inArray(session.userId, ids))
    if (single) return
    await tx.insert(audit).values(
      targets.map((row) => ({
        actor: actor.name,
        actorId: actor.id,
        time: Date.now(),
        action: disable ? '批量停用' : '批量启用',
        target: '成员 · ' + row.name + ' (' + row.id + ')',
        success: true,
      })),
    )
  })
}

function cell(text: string) {
  const value = /^[\s\p{Cc}]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text) ? "'" + text : text
  return '"' + value.replaceAll('"', '""') + '"'
}

export async function downloadMembers(data: Database, actor: Principal, form: FormData) {
  requireAccess(actor, 'users.export')
  if (!(await flags(data))['users.export']) throw new RequestError('系统已关闭成员导出', 403)
  const range = form.get('range')
  if (range !== 'selected' && range !== 'filtered') throw new RequestError('请选择导出范围')
  const query = new URLSearchParams()
  for (const key of ['filter', 'q', 'sort', 'direction']) {
    const value = form.get(key)
    if (typeof value === 'string') query.set(key, value)
  }
  const rows = await exportMembers(
    data,
    actor,
    query,
    range === 'selected' ? selected(form) : undefined,
  )
  const lines = rows.map((row) =>
    [row.name, row.email, row.title, row.roleName, row.disabled ? '已停用' : '正常']
      .map(cell)
      .join(','),
  )
  const response = new Response('\uFEFF姓名,邮箱,简介,角色,状态\r\n' + lines.join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="members.csv"',
      'Cache-Control': 'private, no-store',
    },
  })
  return { response, count: rows.length }
}
