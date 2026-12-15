import { eq } from 'drizzle-orm'
import { can, type Principal } from '../../lib/access'
import { parseForm, schemas } from '../../lib/forms'
import type { Database } from '../database'
import { user } from '../schema'
import { requireAccess, RequestError } from '../permissions'
import { postgresStorage } from './storage'
import { prepareFile } from './upload'

function owner(actor: Principal) {
  requireAccess(actor, 'files.read')
  return can(actor, 'files.all') ? undefined : actor.id
}
export function listFiles({ db }: Database, actor: Principal) {
  return postgresStorage(db).list(owner(actor))
}
export async function fileResponse(
  { db }: Database,
  actor: Principal,
  query: URLSearchParams,
  avatar: boolean,
) {
  const scope = avatar ? (can(actor, 'users.read') ? undefined : actor.id) : owner(actor)
  const download = !avatar && query.get('download') === '1'
  const file = await postgresStorage(db).get(query.get('id') ?? '', scope, avatar, download)
  if (!file?.content) throw new RequestError('文件不存在或不可访问', 404)
  const type = download
    ? file.mime
    : file.mime === 'text/plain'
      ? 'text/plain; charset=utf-8'
      : 'image/webp'
  return new Response(new Uint8Array(file.content), {
    headers: {
      'Content-Type': type,
      'Content-Disposition': download
        ? "attachment; filename*=UTF-8''" + encodeURIComponent(file.name).replaceAll("'", '%27')
        : 'inline',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}
export async function manageFile(
  { db }: Database,
  actor: Principal,
  form: FormData,
  remove: boolean,
) {
  const scope = owner(actor)
  const storage = postgresStorage(db)
  if (remove) {
    requireAccess(actor, 'files.delete')
    const id = form.get('id')
    if (typeof id !== 'string' || !id) throw new RequestError('请选择文件')
    const row = await storage.remove(id, scope)
    if (!row) throw new RequestError('文件不存在或不可访问', 404)
    return row.name
  }
  requireAccess(actor, 'files.upload')
  const file = await prepareFile(form.get('file'), actor.id, false)
  await storage.put(file)
  return file.name
}

export async function saveProfile({ db }: Database, actor: Principal, form: FormData) {
  if (form.get('id') || form.has('role') || form.has('email'))
    throw new RequestError('只能修改本人的姓名、简介和头像', 403)
  const { avatar, name, title } = parseForm(schemas.profile, form)
  const input = form.get('photo')
  const upload =
    avatar === 'uploaded' && input instanceof File && input.size
      ? await prepareFile(input, actor.id, true)
      : null
  await db.transaction(async (tx) => {
    const [current] = await tx
      .select({ image: user.image })
      .from(user)
      .where(eq(user.id, actor.id))
      .for('update')
    const storage = postgresStorage(tx)
    let image: string | null = avatar === 'initials' ? null : avatar
    if (avatar === 'uploaded' && !upload) {
      if (!current?.image?.startsWith('avatar:')) throw new RequestError('请先选择头像图片')
      image = current.image
    } else {
      await storage.clearAvatar(actor.id)
      if (upload) {
        await storage.put(upload)
        image = 'avatar:' + upload.id
      }
    }
    await tx
      .update(user)
      .set({ name, title, image, updatedAt: new Date() })
      .where(eq(user.id, actor.id))
  })
  return actor.id
}
