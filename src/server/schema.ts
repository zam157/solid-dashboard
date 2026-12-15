import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
  bytea,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core'
import type { Grant } from '../lib/access'

const date = (name: string) => timestamp(name, { withTimezone: true })
const timestamps = () => ({
  createdAt: date('created_at').notNull().defaultNow(),
  updatedAt: date('updated_at').notNull().defaultNow(),
})

export const user = pgTable(
  'user',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    email: text().notNull().unique(),
    emailVerified: boolean('email_verified').default(false).notNull(),
    image: text(),
    title: text(),
    role: text().default('user').notNull(),
    banned: boolean().default(false).notNull(),
    banReason: text('ban_reason'),
    banExpires: date('ban_expires'),
    ...timestamps(),
  },
  (t) => [index('user_created').on(t.createdAt, t.id)],
)

const userId = () =>
  text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' })

export const session = pgTable(
  'session',
  {
    id: text().primaryKey(),
    expiresAt: date('expires_at').notNull(),
    token: text().notNull().unique(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: userId(),
    impersonatedBy: text('impersonated_by'),
    ...timestamps(),
  },
  (t) => [index('session_user').on(t.userId)],
)

export const account = pgTable(
  'account',
  {
    id: text().primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: userId(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: date('access_token_expires_at'),
    refreshTokenExpiresAt: date('refresh_token_expires_at'),
    scope: text(),
    password: text(),
    ...timestamps(),
  },
  (t) => [
    index('account_user').on(t.userId),
    uniqueIndex('account_provider').on(t.providerId, t.accountId),
  ],
)

export const verification = pgTable(
  'verification',
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: date('expires_at').notNull(),
    ...timestamps(),
  },
  (t) => [index('verification_identifier').on(t.identifier)],
)

export const rateLimit = pgTable('rate_limit', {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
})

export const roles = pgTable(
  'dashboard_role',
  {
    id: text().primaryKey(),
    name: text().notNull(),
    permissions: jsonb().$type<Grant[]>().notNull(),
  },
  (t) => [uniqueIndex('role_name').on(sql`lower(${t.name})`)],
)

export const audit = pgTable(
  'dashboard_audit',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    time: bigint({ mode: 'number' }).notNull(),
    actor: text().notNull(),
    actorId: text('actor_id'),
    action: text().notNull(),
    target: text().notNull(),
    success: boolean().notNull(),
  },
  (t) => [index('audit_time').on(t.time, t.id)],
)

export const dictionaries = pgTable('dashboard_dictionary', {
  code: text().primaryKey(),
  name: text().notNull(),
  enabled: boolean().notNull(),
})
export const options = pgTable(
  'dashboard_option',
  {
    id: text().primaryKey(),
    dictionary: text()
      .notNull()
      .references(() => dictionaries.code),
    value: text().notNull(),
    label: text().notNull(),
    position: integer().notNull(),
    enabled: boolean().notNull(),
  },
  (t) => [uniqueIndex('option_value').on(t.dictionary, t.value)],
)

export const settingChanges = pgTable(
  'dashboard_setting_change',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    key: text().notNull(),
    enabled: boolean().notNull(),
    actor: text().notNull(),
    actorId: text('actor_id').notNull(),
    time: bigint({ mode: 'number' }).notNull(),
  },
  (t) => [index('setting_latest').on(t.key, t.id)],
)

export const notices = pgTable('dashboard_notice', {
  id: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  category: text(),
  audience: text().array().notNull(),
  audienceNames: text('audience_names').array().notNull(),
  author: text().notNull(),
  authorId: text('author_id').notNull(),
  time: bigint({ mode: 'number' }).notNull(),
  withdrawn: boolean().notNull().default(false),
})
export const receipts = pgTable(
  'dashboard_receipt',
  {
    noticeId: text('notice_id')
      .notNull()
      .references(() => notices.id),
    userId: userId(),
    readAt: bigint('read_at', { mode: 'number' }).notNull(),
  },
  (t) => [uniqueIndex('notice_reader').on(t.noticeId, t.userId)],
)

export const files = pgTable(
  'dashboard_file',
  {
    id: text().primaryKey(),
    userId: userId(),
    name: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull(),
    time: bigint({ mode: 'number' }).notNull(),
    avatar: boolean().notNull(),
    content: bytea().notNull(),
    preview: bytea(),
  },
  (t) => [
    index('file_owner_time').on(t.userId, t.time),
    uniqueIndex('one_avatar_per_user')
      .on(t.userId)
      .where(sql`${t.avatar}`),
  ],
)

export const menuConfig = pgTable('dashboard_menu', {
  id: integer().primaryKey(),
  revision: integer().notNull(),
  layout: jsonb().$type<import('../lib/menu').MenuLayout>().notNull(),
})
