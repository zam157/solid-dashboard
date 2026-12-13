import { query } from '@solidjs/router'
import { getRequestEvent } from '@solidjs/web'
import { identify, workspace } from '../server/db'
import { database } from '../server/session'

export const getWorkspace = query(async () => {
  'use server'
  const event = getRequestEvent()
  if (!event) throw new Error('缺少请求上下文')
  const data = await database()
  const actor = await identify(data, event.request.headers)
  return actor
    ? workspace(data, actor, new URL(event.request.url).pathname.replace(/\/+$/, ''))
    : null
}, 'workspace')
