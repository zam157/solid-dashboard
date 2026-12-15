import { and, desc, eq } from 'drizzle-orm'
import type { Database } from '../database'
import { files, user } from '../schema'

type Connection = Database['db'] | Parameters<Parameters<Database['db']['transaction']>[0]>[0]

interface FileStorage {
  list(owner?: string): Promise<import('../../lib/files').FileEntry[]>
  put(file: typeof files.$inferInsert): Promise<unknown>
  get(
    id: string,
    owner: string | undefined,
    avatar: boolean,
    download: boolean,
  ): Promise<{ name: string; mime: string; content: Buffer | null } | undefined>
  remove(id: string, owner?: string): Promise<{ name: string } | undefined>
  clearAvatar(owner: string): Promise<unknown>
}

export function postgresStorage(db: Connection): FileStorage {
  function scope(owner?: string, avatar = false) {
    return and(eq(files.avatar, avatar), owner ? eq(files.userId, owner) : undefined)
  }
  return {
    list(owner?: string) {
      return db
        .select({
          id: files.id,
          name: files.name,
          size: files.size,
          mime: files.mime,
          time: files.time,
          owner: user.name,
        })
        .from(files)
        .innerJoin(user, eq(files.userId, user.id))
        .where(scope(owner))
        .orderBy(desc(files.time))
    },
    put(file: typeof files.$inferInsert) {
      return db.insert(files).values(file)
    },
    async get(id: string, owner: string | undefined, avatar: boolean, download: boolean) {
      const [row] = await db
        .select({
          name: files.name,
          mime: files.mime,
          content: download || avatar ? files.content : files.preview,
        })
        .from(files)
        .where(and(eq(files.id, id), scope(owner, avatar)))
      return row
    },
    async remove(id: string, owner?: string) {
      const [row] = await db
        .delete(files)
        .where(and(eq(files.id, id), scope(owner)))
        .returning({ name: files.name })
      return row
    },
    clearAvatar(owner: string) {
      return db.delete(files).where(scope(owner, true))
    },
  }
}
