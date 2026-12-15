import { isUtf8 } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import sharp from 'sharp'
import { avatarLimit, fileLimit, imageTypes } from '../../lib/files'
import { RequestError } from '../permissions'

export async function readForm(request: Request) {
  const limit = fileLimit + 128 * 1024
  const tooLarge = () => new RequestError('请求过大，单个文件最多 10 MB', 413)
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge()
  let total = 0
  const stream = request.body?.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        total += chunk.byteLength
        if (total > limit) throw tooLarge()
        controller.enqueue(chunk)
      },
    }),
  )
  try {
    return await new Response(stream, {
      headers: { 'content-type': request.headers.get('content-type') ?? '' },
    }).formData()
  } catch (error) {
    if (error instanceof RequestError) throw error
    throw new RequestError('无法解析表单')
  }
}

async function thumbnail(bytes: Buffer, mime: string, avatar: boolean) {
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  const png = bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
  const webp = bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!jpeg && !png && !webp) throw new RequestError('图片格式无效')
  try {
    const image = sharp(bytes, { limitInputPixels: 25000000, failOn: 'warning' })
    const meta = await image.metadata()
    if (mime !== 'image/' + meta.format || (meta.pages ?? 1) > 1) throw new Error()
    const edge = avatar ? 256 : 1280
    return await image
      .rotate()
      .resize(edge, edge, { fit: avatar ? 'cover' : 'inside', withoutEnlargement: !avatar })
      .webp({ quality: 85 })
      .toBuffer()
  } catch {
    throw new RequestError('请使用有效的静态 JPG、PNG 或 WebP 图片，最多 2500 万像素')
  }
}

const extensions = new Map([
  ['image/jpeg', /\.jpe?g$/i],
  ['image/png', /\.png$/i],
  ['image/webp', /\.webp$/i],
  ['text/plain', /\.txt$/i],
  ['application/pdf', /\.pdf$/i],
])

export async function prepareFile(
  input: FormDataEntryValue | null,
  userId: string,
  avatar: boolean,
) {
  if (!input || typeof input === 'string' || !input.size) throw new RequestError('请选择非空文件')
  if (input.size > (avatar ? avatarLimit : fileLimit))
    throw new RequestError(avatar ? '头像最多 5 MB' : '文件最多 10 MB', 413)
  const bytes = Buffer.from(await input.arrayBuffer())
  const name = input.name.replace(/[\\/\p{Cc}\p{Cf}]/gu, '_').trim()
  if (!name || name.length > 180) throw new RequestError('文件名应为 1 至 180 个字符')
  if (!avatar && !extensions.get(input.type)?.test(name))
    throw new RequestError('请使用与文件类型匹配的 JPG、PNG、WebP、TXT 或 PDF 扩展名')
  let preview: Buffer | null = null
  if (imageTypes.includes(input.type)) preview = await thumbnail(bytes, input.type, avatar)
  else if (avatar) throw new RequestError('头像仅支持 JPG、PNG 和 WebP')
  else if (input.type === 'text/plain') {
    if (!isUtf8(bytes)) throw new RequestError('请上传 UTF-8 文本')
    preview = bytes.subarray(0, 65536)
  } else if (input.type !== 'application/pdf' || bytes.toString('ascii', 0, 5) !== '%PDF-')
    throw new RequestError('仅支持 JPG、PNG、WebP、TXT 和 PDF')
  const content = avatar && preview ? preview : bytes
  return {
    id: randomUUID(),
    userId,
    avatar,
    time: Date.now(),
    name: avatar ? 'avatar.webp' : name,
    mime: avatar ? 'image/webp' : input.type,
    size: content.length,
    content,
    preview: avatar ? null : preview,
  }
}
