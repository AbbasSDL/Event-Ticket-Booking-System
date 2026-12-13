import { ApiError, httpError } from './apiError'
import {
  expireSession,
  getRequestCredentials,
  isCurrentSession,
  SESSION_EXPIRED_MESSAGE,
} from './session'

type RequestBody =
  | { json: object; body?: never; contentType?: never }
  | { body?: BodyInit; contentType?: string; json?: never }

type ApiRequestOptions = RequestBody & {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  auth?: boolean
  signal?: AbortSignal
  timeoutMs?: number
  errorMessage?: string
  headers?: HeadersInit
  responseType?: 'blob'
}

const DEFAULT_TIMEOUT_MS = 15_000

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text.trim()) return undefined

  try {
    const value: unknown = JSON.parse(text)
    return value
  } catch {
    return undefined
  }
}

/** API endpoints use the page origin in production and the Vite proxy in development. */
export async function request(
  path: `/api/${string}`,
  options: ApiRequestOptions = {},
): Promise<unknown> {
  const credentials = options.auth === false ? null : getRequestCredentials()
  if (credentials && !credentials.token) {
    throw new ApiError('Please sign in again.', 'http', 401)
  }

  const headers = new Headers(options.headers)
  headers.set('Accept', options.responseType === 'blob' ? 'image/*' : 'application/json')
  if (credentials?.token) headers.set('Authorization', `Bearer ${credentials.token}`)
  if (options.json) headers.set('Content-Type', 'application/json')
  if (options.contentType) headers.set('Content-Type', options.contentType)

  const timeout = new AbortController()
  const signal = options.signal ? AbortSignal.any([options.signal, timeout.signal]) : timeout.signal
  const timer = window.setTimeout(() => timeout.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

  try {
    const response = await fetch(path, {
      method: options.method,
      headers,
      body: options.json ? JSON.stringify(options.json) : options.body,
      signal,
    })

    if (credentials && response.status === 401 && isCurrentSession(credentials)) {
      expireSession()
      throw new ApiError(SESSION_EXPIRED_MESSAGE, 'http', 401)
    }

    const body =
      response.ok && options.responseType === 'blob'
        ? await response.blob()
        : await readBody(response)
    signal.throwIfAborted()
    if (credentials && !isCurrentSession(credentials)) {
      throw new DOMException('The session changed.', 'AbortError')
    }
    if (!response.ok) {
      throw httpError(
        response.status,
        body,
        options.errorMessage ?? 'The request could not be completed.',
      )
    }
    return body
  } catch (error) {
    if (options.signal?.aborted) throw options.signal.reason
    if (timeout.signal.aborted) {
      throw new ApiError('The request took too long. Please try again.', 'timeout')
    }
    if (
      error instanceof ApiError ||
      (error instanceof DOMException && error.name === 'AbortError')
    ) {
      throw error
    }
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      'network',
    )
  } finally {
    window.clearTimeout(timer)
  }
}
