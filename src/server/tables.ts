import type { SQLOutputValue } from 'node:sqlite'
import { builtins, type Principal, type Member, type Role, type Permission } from '../lib/access'
import { defaults, type AuditEvent, type Page, type TableName } from '../lib/tables'
import { RequestError, requireAccess } from './permissions'
import type { Database } from './database'

type Row = Record<string, SQLOutputValue>

const roleSource = `(
  SELECT json_extract(value,'$.id') id, json_extract(value,'$.name') name,
    json_extract(value,'$.permissions') permissions, 1 builtin FROM json_each(?)
  UNION ALL SELECT id, name, permissions, 0 FROM dashboard_role
)`
const roleParams = [JSON.stringify(builtins)]
const userSource = `(
  SELECT u.id, u.name, u.email, u.title, u.role, u.createdAt,
    coalesce(u.banned,0) disabled, r.name roleName
  FROM user u LEFT JOIN ${roleSource} r ON u.role = r.id
)`

function member(row: Row): Member {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    title: String(row.title ?? ''),
    roleId: String(row.role),
    roleName: String(row.roleName ?? '未分配'),
    disabled: Boolean(row.disabled),
  }
}

function role(row: Row): Role {
  return {
    id: String(row.id),
    name: String(row.name),
    builtin: Boolean(row.builtin),
    permissions: JSON.parse(String(row.permissions)),
  }
}

export function findRole({ db }: Database, id: string) {
  const row = db.prepare(`SELECT * FROM ${roleSource} WHERE id=?`).get(...roleParams, id)
  return row && role(row)
}

export function previewMembers({ db }: Database, actor: Principal) {
  requireAccess(actor, 'users.read')
  return db
    .prepare(`SELECT * FROM ${userSource} ORDER BY createdAt,id LIMIT 5`)
    .all(...roleParams)
    .map(member)
}

export function findMember({ db }: Database, actor: Principal, id: string) {
  requireAccess(actor, 'users.read')
  const row = db.prepare(`SELECT * FROM ${userSource} WHERE id=?`).get(...roleParams, id)
  return row ? member(row) : null
}

interface Listing<T> {
  name: TableName
  permission: Permission
  source: string
  params: string[]
  search: string[]
  sorts: Record<string, string>
  filters: Record<string, string>
  map: (row: Row) => T
}

function page<T>(
  { db }: Database,
  actor: Principal,
  table: Listing<T>,
  query: URLSearchParams,
): Page<T> {
  requireAccess(actor, table.permission)
  const initial = defaults[table.name]
  const sort = query.get('sort') ?? initial.sort
  const direction = query.get('direction') ?? initial.direction
  const filter = query.get('filter') || 'all'
  const term = (query.get('q') ?? '').trim()
  const size = Number(query.get('size') ?? 10)
  const requested = Number(query.get('page') ?? 1)
  if (
    !Object.hasOwn(table.sorts, sort) ||
    !Object.hasOwn(table.filters, filter) ||
    (direction !== 'asc' && direction !== 'desc') ||
    term.length > 120 ||
    ![5, 10, 20, 50].includes(size) ||
    !Number.isSafeInteger(requested) ||
    requested < 1
  )
    throw new RequestError('无效的分页、筛选或排序参数')

  const conditions = [table.filters[filter]]
  const params = [...table.params]
  if (term) {
    conditions.push(
      '(' + table.search.map((column) => `instr(lower(${column}),lower(?)) > 0`).join(' OR ') + ')',
    )
    params.push(...table.search.map(() => term))
  }
  const from = `FROM ${table.source} WHERE ${conditions.join(' AND ')}`
  const total = Number(db.prepare(`SELECT count(*) n ${from}`).get(...params)?.n)
  const current = Math.min(requested, Math.max(1, Math.ceil(total / size)))
  const order = `${table.sorts[sort]} ${direction}, id ${direction}`
  const rows = db
    .prepare(`SELECT * ${from} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...params, size, (current - 1) * size)
    .map(table.map)
  return { rows, total, page: current, size }
}

export function usersPage(data: Database, actor: Principal, query = new URLSearchParams()) {
  return page(
    data,
    actor,
    {
      name: 'users',
      permission: 'users.read',
      source: userSource,
      params: roleParams,
      search: ['name', 'title', 'email', 'roleName'],
      sorts: {
        created: 'createdAt',
        name: 'name COLLATE NOCASE',
        role: 'roleName',
        status: 'disabled',
        email: 'email',
      },
      filters: { all: '1', active: 'disabled=0', disabled: 'disabled=1' },
      map: member,
    },
    query,
  )
}

export function rolesPage(data: Database, actor: Principal, query = new URLSearchParams()) {
  return page(
    data,
    actor,
    {
      name: 'roles',
      permission: 'roles.read',
      source: roleSource,
      params: roleParams,
      search: ['name'],
      sorts: { name: 'name COLLATE NOCASE', builtin: 'builtin' },
      filters: { all: '1', builtin: 'builtin=1', custom: 'builtin=0' },
      map: role,
    },
    query,
  )
}

export function auditPage(data: Database, actor: Principal, query = new URLSearchParams()) {
  return page<AuditEvent>(
    data,
    actor,
    {
      name: 'audit',
      permission: 'audit.read',
      source: 'dashboard_audit',
      params: [],
      search: ['actor', 'actor_id', 'action', 'target'],
      sorts: { time: 'time', actor: 'actor', success: 'success', action: 'action' },
      filters: { all: '1', success: 'success=1', failure: 'success=0' },
      map: (row) => ({
        id: Number(row.id),
        time: Number(row.time),
        actor: String(row.actor),
        actorId: row.actor_id ? String(row.actor_id) : null,
        action: String(row.action),
        target: String(row.target),
        success: Boolean(row.success),
      }),
    },
    query,
  )
}
