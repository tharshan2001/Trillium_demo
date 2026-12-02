import { delay, http, HttpResponse } from 'msw'
import { can } from '@/lib/permissions'
import { getDb, persist } from './db'
import { runReminders } from './reminder-engine'

export const API = `${import.meta.env.BASE_URL}api`

export const json = (data, status = 200) => HttpResponse.json(data, { status })

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message)
    this.status = status
    this.extra = extra
  }
}

export const fail = (status, message, extra) => {
  throw new HttpError(status, message, extra)
}

export const validationError = (errors, message = 'Please correct the highlighted fields.') => fail(422, message, { errors })

export function currentUser(request) {
  const header = request.headers.get('Authorization') ?? ''
  const match = header.match(/^Bearer demo\.(\d+)\./)
  if (!match) return null
  return getDb().users.find((u) => u.user_id === Number(match[1]) && u.is_active) ?? null
}

/** Resolve the signed-in user and enforce a permission from the shared role map. */
export function requireUser(request, permission) {
  const user = currentUser(request)
  if (!user) fail(401, 'Your session has expired. Please sign in again.')
  if (permission && !can(user, permission)) fail(403, 'You do not have permission to perform this action.')
  return user
}

export async function readBody(request) {
  const type = request.headers.get('Content-Type') ?? ''
  if (type.includes('multipart/form-data')) return request.formData()
  const text = await request.text()
  return text ? JSON.parse(text) : {}
}

/**
 * Wrap a resolver: simulated latency, reminder engine tick, error mapping and
 * persistence after successful writes.
 */
function wrap(method, resolver) {
  return async (info) => {
    await delay(method === 'get' ? 120 : 220)
    try {
      runReminders()
      const result = await resolver(info)
      if (method !== 'get') {
        runReminders({ force: true })
        persist()
      }
      return result instanceof Response ? result : json(result ?? { ok: true })
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ message: error.message, ...error.extra }, error.status)
      }
      console.error('[mock api]', error)
      return json({ message: 'Unexpected server error in the mock API.' }, 500)
    }
  }
}

export const route = {
  get: (path, resolver) => http.get(`${API}${path}`, wrap('get', resolver)),
  post: (path, resolver) => http.post(`${API}${path}`, wrap('post', resolver)),
  put: (path, resolver) => http.put(`${API}${path}`, wrap('put', resolver)),
  delete: (path, resolver) => http.delete(`${API}${path}`, wrap('delete', resolver)),
}

export function paginate(rows, url, defaultPerPage = 10) {
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1))
  const perPage = Math.min(100, Math.max(1, Number(url.searchParams.get('per_page') ?? defaultPerPage)))
  const total = rows.length
  return {
    data: rows.slice((page - 1) * perPage, page * perPage),
    meta: { page, per_page: perPage, total, last_page: Math.max(1, Math.ceil(total / perPage)) },
  }
}
