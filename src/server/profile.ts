import type { LoginSession } from '../lib/profile'
import type { Database } from './database'
import { RequestError } from './permissions'

function device(agent = '') {
  const browser = /Edg/i.test(agent)
    ? 'Edge'
    : /Firefox|FxiOS/i.test(agent)
      ? 'Firefox'
      : /Chrome|CriOS/i.test(agent)
        ? 'Chrome'
        : /Safari/i.test(agent)
          ? 'Safari'
          : '浏览器'
  const platform = /Android/i.test(agent)
    ? 'Android'
    : /iPhone|iPad/i.test(agent)
      ? 'iOS'
      : /Windows/i.test(agent)
        ? 'Windows'
        : /Macintosh/i.test(agent)
          ? 'macOS'
          : /Linux/i.test(agent)
            ? 'Linux'
            : '未知设备'
  return {
    device: platform + ' · ' + browser,
    mobile: platform === 'Android' || platform === 'iOS',
  }
}

async function ownSessions({ auth }: Database, headers: Headers) {
  const current = await auth.api.getSession({ headers })
  if (!current) throw new RequestError('请重新登录', 401)
  const sessions = await auth.api.listSessions({ headers })
  return sessions
    .filter((item) => item.userId === current.user.id && item.expiresAt.getTime() > Date.now())
    .map((item) => ({ ...item, current: item.id === current.session.id }))
}

export async function listDevices(data: Database, headers: Headers): Promise<LoginSession[]> {
  const sessions = await ownSessions(data, headers)
  return sessions
    .map((item) => ({
      id: item.id,
      current: item.current,
      createdAt: item.createdAt.getTime(),
      expiresAt: item.expiresAt.getTime(),
      ...device(item.userAgent ?? ''),
    }))
    .sort((a, b) => Number(b.current) - Number(a.current) || b.createdAt - a.createdAt)
}

export async function revokeDevice(data: Database, headers: Headers, id: string) {
  const target = (await ownSessions(data, headers)).find((item) => item.id === id)
  if (!target) throw new RequestError('该会话不存在或已过期', 404)
  if (target.current) throw new RequestError('请通过账号菜单退出当前设备')
  await data.auth.api.revokeSession({ headers, body: { token: target.token } })
}
