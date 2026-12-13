import { can, type Principal, type Permission } from '../lib/access'

export class RequestError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export function requireAccess(actor: Principal, permission: Permission) {
  if (!can(actor, permission)) throw new RequestError('没有执行此操作的权限', 403)
}
