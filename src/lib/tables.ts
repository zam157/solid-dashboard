import type { Member, Role } from './access'

export interface AuditEvent {
  id: number
  time: number
  actor: string
  actorId: string | null
  action: string
  target: string
  success: boolean
}

export interface Tables {
  users: Member
  roles: Role
  audit: AuditEvent
}

export type TableName = keyof Tables
export interface Page<T> {
  rows: T[]
  total: number
  page: number
  size: number
}

export const defaults: Record<TableName, { sort: string; direction: string }> = {
  users: { sort: 'created', direction: 'asc' },
  roles: { sort: 'builtin', direction: 'desc' },
  audit: { sort: 'time', direction: 'desc' },
}
