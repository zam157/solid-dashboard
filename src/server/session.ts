import 'server-only'
import { env } from 'virtual:solid-env/server'
import { openDatabase } from './database'

let connection: ReturnType<typeof openDatabase> | undefined
export function database() {
  return (connection ??= openDatabase(env.SESSION_SECRET, env.BETTER_AUTH_URL, env.DATABASE_PATH))
}
