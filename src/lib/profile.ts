export const avatars = {
  initials: '姓名缩写',
  cat: '小猫',
  rabbit: '兔子',
  bird: '小鸟',
  fish: '小鱼',
  sprout: '幼苗',
}

export type AvatarKey = keyof typeof avatars
export function isAvatar(value: unknown): value is AvatarKey {
  return typeof value === 'string' && Object.hasOwn(avatars, value)
}

export interface LoginSession {
  id: string
  current: boolean
  device: string
  mobile: boolean
  createdAt: number
  expiresAt: number
}
