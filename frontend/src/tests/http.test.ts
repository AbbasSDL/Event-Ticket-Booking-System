import { afterEach, describe, expect, it, vi } from 'vitest'
import { listEvents, uploadEventImage } from '../features/events/api'
import { request } from '../services/http'
import {
  AUTHENTICATION_EXPIRED_EVENT,
  clearSession,
  readSession,
  saveSession,
} from '../services/session'

const loginResult = {
  access_token: 'synthetic-session',
  expires_in: 1800,
  token_type: 'bearer',
  role: 'user',
  profile_complete: true,
} as const

afterEach(() => {
  clearSession()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('API trust boundaries', () => {
  it('rejects malformed event records before rendering them', async () => {
    saveSession(loginResult)
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ items: [{ id: 2 }] }))
    await expect(listEvents()).rejects.toMatchObject({ kind: 'invalid-response' })
  })

  it('shows a safe message when an API error contains undocumented details', async () => {
    saveSession(loginResult)
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ detail: 'Internal diagnostic text' }, { status: 500 }),
    )
    await expect(listEvents()).rejects.toMatchObject({
      kind: 'http',
      status: 500,
      message: 'The server is unavailable. Please try again shortly.',
    })
  })

  it('expires the current session when the raw image upload is unauthorized', async () => {
    saveSession(loginResult)
    vi.spyOn(window, 'dispatchEvent')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({}, { status: 401 }))
    const image = new File(['test image'], 'photo.png', { type: 'image/png' })

    await expect(uploadEventImage(2, image)).rejects.toMatchObject({ status: 401 })
    expect(readSession()).toBeNull()
    expect(window.dispatchEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        type: AUTHENTICATION_EXPIRED_EVENT,
      }),
    )
  })

  it('keeps a newer login when an old request returns unauthorized', async () => {
    saveSession(loginResult)
    let finish: (value: Response) => void = () => undefined
    vi.spyOn(globalThis, 'fetch').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const pending = listEvents()
    saveSession({ ...loginResult, role: 'admin' })
    finish(Response.json({}, { status: 401 }))

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(readSession()).toMatchObject({ role: 'admin' })
  })

  it('cancels a timed-out request without retrying a write', async () => {
    vi.useFakeTimers()
    saveSession(loginResult)
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          const signal = init?.signal
          signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
        }),
    )
    const pending = request('/api/events', { method: 'POST', json: {}, timeoutMs: 100 })
    const rejection = expect(pending).rejects.toMatchObject({ kind: 'timeout' })
    await vi.advanceTimersByTimeAsync(100)
    await rejection
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('lets the browser supply the multipart boundary', async () => {
    saveSession(loginResult)
    const body = new FormData()
    body.append('image', 'example')
    const send = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(null, { status: 204 }))

    await request('/api/events', { method: 'POST', body })

    const [, init] = send.mock.calls[0] ?? []
    expect(init?.body).toBe(body)
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false)
  })
})
