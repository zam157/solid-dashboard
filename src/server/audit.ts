import { systemActions } from '../lib/system'
import { eq } from 'drizzle-orm'
import { roles, user, audit } from './schema'
import type { Principal } from '../lib/access'
import type { Database } from './database'

export const loginAction = '登录'

const actions: Record<string, string> = {
  ...systemActions,
  bulkEnable: '批量启用',
  bulkDisable: '批量停用',
  export: '导出成员',
  login: loginAction,
  logout: '退出登录',
  password: '修改密码',
  profile: '修改个人资料',
  revoke: '撤销登录会话',
  create: '创建成员',
  edit: '编辑成员',
  assign: '分配角色',
  disable: '停用账号',
  enable: '启用账号',
  reset: '重置密码',
  role: '保存角色',
}

export async function record(
  data: Database,
  actor: Pick<Principal, 'id' | 'name'> | null,
  operation: string,
  targetId: string | undefined,
  success: boolean,
) {
  const { db } = data
  const action = Object.hasOwn(actions, operation) ? actions[operation] : '未知操作'
  let target = '工作区'
  if (Object.hasOwn(systemActions, operation)) target = success && targetId ? targetId : action
  else if (operation === 'export') {
    target = success ? '成员 · ' + targetId + ' 条' : '成员'
  } else if (operation === 'role') {
    const [role] = await db
      .select({ name: roles.name })
      .from(roles)
      .where(eq(roles.id, targetId ?? ''))
    target = role ? `角色 · ${role.name} (${targetId})` : '角色'
  } else if (
    [
      'create',
      'edit',
      'assign',
      'disable',
      'enable',
      'reset',
      'password',
      'profile',
      'revoke',
    ].includes(operation)
  ) {
    const [member] = await db
      .select({ name: user.name })
      .from(user)
      .where(eq(user.id, targetId ?? ''))
    target = member ? `成员 · ${member.name} (${targetId})` : '成员账号'
  }
  await db.insert(audit).values({
    time: Date.now(),
    actor: actor?.name ?? '未登录',
    actorId: actor?.id ?? null,
    action,
    target,
    success,
  })
}
