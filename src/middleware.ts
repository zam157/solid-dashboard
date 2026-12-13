import type { StartMiddleware } from '@solidjs/vite-plugin'
import { createAPIHandler } from 'filesystem-routing/api'
import routes from 'virtual:file-routes'

export default [
  async (_event, next) => {
    const response = await next()
    response.headers.set('cache-control', 'private, no-store')
    return response
  },
  createAPIHandler(routes),
] satisfies StartMiddleware[]
