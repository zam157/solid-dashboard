import type { Principal } from '../lib/access'
import type { Database } from './database'

const actions: Record<string, string> = {
  login: '登录',
  logout: '退出登录',
  password: '修改密码',
  create: '创建成员',
  edit: '编辑成员',
  disable: '停用账号',
  enable: '启用账号',
  reset: '重置密码',
  role: '保存角色',
}

export function record(
  data: Database,
  actor: Pick<Principal, 'id' | 'name'> | null,
  operation: string,
  targetId: string | undefined,
  success: boolean,
) {
  const { db } = data
  const action = Object.hasOwn(actions, operation) ? actions[operation] : '未知操作'
  let target = '工作区'
  if (operation === 'role') {
    const role = db.prepare('SELECT name FROM dashboard_role WHERE id=?').get(targetId ?? '')
    target = role ? `角色 · ${role.name} (${targetId})` : '角色'
  } else if (['create', 'edit', 'disable', 'enable', 'reset', 'password'].includes(operation)) {
    const member = db.prepare('SELECT name FROM user WHERE id=?').get(targetId ?? '')
    target = member ? `成员 · ${member.name} (${targetId})` : '成员账号'
  }
  db.prepare(
    'INSERT INTO dashboard_audit (time,actor,actor_id,action,target,success) VALUES (?,?,?,?,?,?)',
  ).run(Date.now(), actor?.name ?? '未登录', actor?.id ?? null, action, target, Number(success))
}
