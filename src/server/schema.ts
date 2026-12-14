import { sql } from 'drizzle-orm'
import {
  bigint,
  boolean,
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
