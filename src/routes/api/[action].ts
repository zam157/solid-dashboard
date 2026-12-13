import type { APIHandler } from 'filesystem-routing/api'
import { handleApi } from '../../server/api'
import { database } from '../../server/session'

export const GET: APIHandler = async ({ request }) => handleApi(await database(), request)
export const POST: APIHandler = GET
