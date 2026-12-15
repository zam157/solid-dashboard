export const imageTypes = ['image/jpeg', 'image/png', 'image/webp']
export const fileLimit = 10 * 1024 * 1024
export const avatarLimit = 5 * 1024 * 1024
export interface FileEntry {
  id: string
  name: string
  size: number
  mime: string
  time: number
  owner: string
}
export function fileUrl(id: string, download = false) {
  return '/api/file?id=' + encodeURIComponent(id) + (download ? '&download=1' : '')
}
export function avatarUrl(value?: string | null) {
  return value && /^avatar:[0-9a-f-]{36}$/.test(value)
    ? '/api/avatar?id=' + value.slice(7)
    : undefined
}
