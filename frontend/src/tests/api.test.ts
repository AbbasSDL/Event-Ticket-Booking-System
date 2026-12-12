import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bookEvent,
  cancelBooking,
  clearCancelledBookings,
  listMyBookings,
} from '../features/bookings/api'
import { importEventPreview, listEvents, uploadEventImage } from '../features/events/api'
import { getProfile, updateProfile } from '../features/profile/api'

afterEach(() => {
  sessionStorage.clear()
  vi.restoreAllMocks()
})

describe('authenticated event API', () => {
  it('sends the signed-in token when loading events', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(listEvents()).resolves.toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [, request] = fetchMock.mock.calls[0] ?? []
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer test-token')
  })

  it('reports an expired session instead of making an unauthenticated request', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')

    await expect(listEvents()).rejects.toThrow('Please sign in again.')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('loads the signed-in user ticket list', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: 9,
              event_id: 1,
              tickets: 2,
              total_price: '50.00',
              payment_method: 'demo_upi',
              booked_at: '2030-07-01T10:00:00Z',
              status: 'confirmed',
              event: {
                id: 1,
                event_code: 'MUSIC-01',
                name: 'Summer Concert',
                venue: 'City Hall',
                starts_at: '2030-08-15T18:00:00Z',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const bookings = await listMyBookings()

    expect(bookings).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/bookings/me')
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer test-token')
  })

  it('cancels a booking through the authenticated endpoint', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 9,
          event_id: 1,
          tickets: 2,
          total_price: '50.00',
          payment_method: 'demo_card',
          booked_at: '2030-07-01T10:00:00Z',
          status: 'cancelled',
          event: {
            id: 1,
            event_code: 'MUSIC-01',
            name: 'Summer Concert',
            venue: 'City Hall',
            starts_at: '2030-08-15T18:00:00Z',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(cancelBooking(9)).resolves.toMatchObject({
      id: 9,
      status: 'cancelled',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/9/cancel',
      expect.objectContaining({ method: 'POST' }),
    )
  })

  it('uploads event media with the signed-in token and image content type', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const image = new File(['png bytes'], 'poster.png', { type: 'image/png' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 1,
          event_code: 'MUSIC-01',
          name: 'Summer Concert',
          venue: 'City Hall',
          category: 'Music',
          starts_at: '2030-08-15T18:00:00Z',
          ticket_price: '25.00',
          seats_available: 40,
          image_url: '/media/events/poster.png',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(uploadEventImage(1, image)).resolves.toMatchObject({
      image_url: '/media/events/poster.png',
    })
    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/events/1/image')
    expect(request?.method).toBe('PUT')
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer test-token')
    expect(new Headers(request?.headers).get('Content-Type')).toBe('image/png')
    expect(request?.body).toBe(image)
  })

  it('requests an authenticated event-link preview', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          name: 'Summer Concert',
          venue: 'City Hall',
          category: 'Music',
          starts_at: '2030-08-15T18:00:00+00:00',
          ticket_price: '25.00',
          image_base64: 'iVBORw0KGgo=',
          image_media_type: 'image/png',
          warnings: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(importEventPreview('https://events.example/summer')).resolves.toMatchObject({
      name: 'Summer Concert',
      image_media_type: 'image/png',
    })
    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe('/api/events/import-preview')
    expect(request?.method).toBe('POST')
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer test-token')
    expect(request?.body).toBe(JSON.stringify({ source_url: 'https://events.example/summer' }))
  })

  it('submits the ticket quantity and demo payment method', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 8,
          event_id: 1,
          tickets: 3,
          total_price: '75.00',
          payment_method: 'demo_upi',
          status: 'confirmed',
          booked_at: '2030-07-01T10:00:00Z',
          event: {
            id: 1,
            event_code: 'MUSIC-01',
            name: 'Summer Concert',
            venue: 'City Hall',
            starts_at: '2030-08-15T18:00:00Z',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    await expect(bookEvent(1, 3, 'demo_upi')).resolves.toMatchObject({
      tickets: 3,
      payment_method: 'demo_upi',
    })
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/events/1/book',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ tickets: 3, payment_method: 'demo_upi' }),
      }),
    )
  })

  it('loads and updates the signed-in user profile', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const profile = {
      id: 1,
      email: 'user@example.com',
      full_name: 'Test User',
      phone_number: '+1 555 0100',
      gender: null,
      address: null,
      role: 'user',
      created_at: '2030-07-01T10:00:00Z',
    }
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () =>
        new Response(JSON.stringify(profile), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    )

    await expect(getProfile()).resolves.toMatchObject({
      full_name: 'Test User',
    })
    await expect(
      updateProfile({
        full_name: 'Updated User',
        phone_number: '+1 555 0199',
        gender: null,
        address: null,
      }),
    ).resolves.toMatchObject({ full_name: 'Test User' })
    const [getUrl, getRequest] = fetchMock.mock.calls[0] ?? []
    expect(getUrl).toBe('/api/auth/profile')
    expect(new Headers(getRequest?.headers).get('Authorization')).toBe('Bearer test-token')
    const [updateUrl, updateRequest] = fetchMock.mock.calls[1] ?? []
    expect(updateUrl).toBe('/api/auth/profile')
    expect(updateRequest?.method).toBe('PUT')
  })

  it('clears only cancelled tickets from the authenticated ticket list', async () => {
    sessionStorage.setItem('access_token', 'test-token')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ hidden_count: 2 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    await expect(clearCancelledBookings()).resolves.toBe(2)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/bookings/me/clear-cancelled',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
