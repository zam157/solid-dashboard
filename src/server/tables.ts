import { and, inArray, asc, desc, eq, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm'
import { audit, roles, user } from './schema'
import { builtins, type Principal, type Member, type Role, type Permission } from '../lib/access'
import { defaults, type AuditEvent, type Page, type TableName } from '../lib/tables'
import { RequestError, requireAccess } from './permissions'
import type { Database } from './database'

function roleSource({ db }: Database) {
  return db
    .select({
      id: roles.id,
      name: roles.name,
      permissions: sql<Role['permissions']>`${roles.permissions}`.as('permissions'),
      builtin: sql<boolean>`false`.as('builtin'),
    })
    .from(roles)
    .unionAll(
      db
        .select({
          id: sql<string>`b.id`.as('id'),
          name: sql<string>`b.name`.as('name'),
          permissions: sql<Role['permissions']>`b.permissions`.as('permissions'),
          builtin: sql<boolean>`true`.as('builtin'),
        })
        .from(
          sql`jsonb_to_recordset(${JSON.stringify(builtins)}::jsonb) as b(id text, name text, permissions jsonb)`,
        ),
    )
    .as('role_list')
}

function userSource(data: Database) {
  const role = roleSource(data)
  return data.db
    .select({
      id: user.id,
      name: user.name,
      image: user.image,
      email: user.email,
      title: sql<string>`coalesce(${user.title}, '')`.as('title'),
      roleId: user.role,
      roleName: sql<string>`coalesce(${role.name}, '未分配')`.as('role_name'),
      disabled: user.banned,
      created: user.createdAt,
    })
    .from(user)
    .leftJoin(role, eq(user.role, role.id))
    .as('members')
}

function member({ id, name, image, email, title, roleId, roleName, disabled }: Member): Member {
  return { id, name, image, email, title, roleId, roleName, disabled }
}

export async function findRole({ db }: Database, id: string): Promise<Role | undefined> {
  const builtin = builtins.find((role) => role.id === id)
  if (builtin) return builtin
  const [row] = await db.select().from(roles).where(eq(roles.id, id))
  return row && { ...row, builtin: false }
}

export async function previewMembers(data: Database, actor: Principal) {
  requireAccess(actor, 'users.read')
  const u = userSource(data)
  return (await data.db.select().from(u).orderBy(u.created, u.id).limit(5)).map(member)
}

export async function memberNames(data: Database, actor: Principal, ids: string[]) {
  requireAccess(actor, 'users.read')
  if (ids.length > 60) throw new RequestError('请求的成员过多')
  return data.db.select({ id: user.id, name: user.name }).from(user).where(inArray(user.id, ids))
}

export async function findMember(data: Database, actor: Principal, id: string) {
  requireAccess(actor, 'users.read')
  const u = userSource(data)
  const [row] = await data.db.select().from(u).where(eq(u.id, id))
  return row ? member(row) : null
}

interface Listing<T> {
  name: TableName
  permission: Permission
  id: SQLWrapper
  search: SQLWrapper[]
  sorts: Record<string, SQLWrapper>
  filters: Record<string, SQL | undefined>
  count: (where: SQL | undefined) => PromiseLike<number>
  fetch: (where: SQL | undefined, order: SQL[], size: number, offset: number) => PromiseLike<T[]>
}

function criteria<T>(actor: Principal, table: Listing<T>, query: URLSearchParams) {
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

  const where = and(
    table.filters[filter],
    term
      ? or(...table.search.map((column) => sql`strpos(lower(${column}), lower(${term})) > 0`))
      : undefined,
  )
  const order = direction === 'asc' ? asc : desc
  return { where, order: [order(table.sorts[sort]), order(table.id)], size, requested }
}

async function page<T>(
  actor: Principal,
  table: Listing<T>,
  query: URLSearchParams,
): Promise<Page<T>> {
  const { where, order, size, requested } = criteria(actor, table, query)
  const total = await table.count(where)
  const current = Math.min(requested, Math.max(1, Math.ceil(total / size)))
  const rows = await table.fetch(where, order, size, (current - 1) * size)
  return { rows, total, page: current, size }
}

function members(data: Database): Listing<Member> {
  const u = userSource(data)
  return {
    name: 'users',
    permission: 'users.read',
    id: u.id,
    search: [u.name, u.title, u.email, u.roleName],
    sorts: {
      created: u.created,
      name: sql`lower(${u.name})`,
      role: u.roleName,
      status: u.disabled,
      email: u.email,
    },
    filters: { all: undefined, active: eq(u.disabled, false), disabled: eq(u.disabled, true) },
    count: (where) => data.db.$count(u, where),
    fetch: async (where, order, size, offset) =>
      (
        await data.db
          .select()
          .from(u)
          .where(where)
          .orderBy(...order)
          .limit(size)
          .offset(offset)
      ).map(member),
  }
}

export function usersPage(data: Database, actor: Principal, query = new URLSearchParams()) {
  return page(actor, members(data), query)
}

export async function exportMembers(
  data: Database,
  actor: Principal,
  query: URLSearchParams,
  ids?: string[],
) {
  requireAccess(actor, 'users.export')
  const table = members(data)
  const { where, order } = criteria(actor, table, query)
  const condition = ids ? and(where, inArray(table.id, ids)) : where
  const rows = await table.fetch(condition, order, 5001, 0)
  if (rows.length > 5000) throw new RequestError('最多导出 5000 条，请缩小筛选范围')
  if (ids && rows.length !== ids.length) throw new RequestError('所选成员已变化，请刷新列表')
  return rows
}

export function rolesPage(data: Database, actor: Principal, query = new URLSearchParams()) {
  const r = roleSource(data)
  return page<Role>(
    actor,
    {
      name: 'roles',
      permission: 'roles.read',
      id: r.id,
      search: [r.name],
      sorts: { name: sql`lower(${r.name})`, builtin: r.builtin },
      filters: { all: undefined, builtin: eq(r.builtin, true), custom: eq(r.builtin, false) },
      count: (where) => data.db.$count(r, where),
      fetch: (where, order, size, offset) =>
        data.db
          .select()
          .from(r)
          .where(where)
          .orderBy(...order)
          .limit(size)
          .offset(offset),
    },
    query,
  )
}

export function auditPage({ db }: Database, actor: Principal, query = new URLSearchParams()) {
  return page<AuditEvent>(
    actor,
    {
      name: 'audit',
      permission: 'audit.read',
      id: audit.id,
      search: [audit.actor, audit.actorId, audit.action, audit.target],
      sorts: { time: audit.time, actor: audit.actor, success: audit.success, action: audit.action },
      filters: {
        all: undefined,
        success: eq(audit.success, true),
        failure: eq(audit.success, false),
      },
      count: (where) => db.$count(audit, where),
      fetch: (where, order, size, offset) =>
        db
          .select()
          .from(audit)
          .where(where)
          .orderBy(...order)
          .limit(size)
          .offset(offset),
    },
    query,
  )
}
