import { invalidResponse } from '../../services/apiError'
import { request } from '../../services/http'
import {
  isDateTime,
  isNonnegativeInteger,
  isPositiveInteger,
  isPrice,
  isRecord,
} from '../../services/validation'
import type { BookingItem, DemoPaymentMethod } from './types'

function isBooking(value: unknown): value is BookingItem {
  return (
    isRecord(value) &&
    isPositiveInteger(value.id) &&
    isPositiveInteger(value.event_id) &&
    isPositiveInteger(value.tickets) &&
    isPrice(value.total_price) &&
    (value.payment_method === 'demo_card' || value.payment_method === 'demo_upi') &&
    isDateTime(value.booked_at) &&
    (value.status === 'confirmed' || value.status === 'cancelled') &&
    isRecord(value.event) &&
    value.event.id === value.event_id &&
    typeof value.event.event_code === 'string' &&
    typeof value.event.name === 'string' &&
    typeof value.event.venue === 'string' &&
    isDateTime(value.event.starts_at)
  )
}

function parseBooking(value: unknown): BookingItem {
  if (!isBooking(value)) invalidResponse('an invalid booking')
  return value
}

export async function bookEvent(
  eventId: number,
  tickets: number,
  paymentMethod: DemoPaymentMethod,
  expectedPrice?: string | number,
): Promise<BookingItem> {
  return parseBooking(
    await request(`/api/events/${eventId}/book`, {
      method: 'POST',
      json: { tickets, payment_method: paymentMethod },
      headers:
        expectedPrice === undefined
          ? undefined
          : { 'X-Eventide-Expected-Price': String(expectedPrice) },
    }),
  )
}

export async function listMyBookings(signal?: AbortSignal): Promise<BookingItem[]> {
  const value = await request('/api/bookings/me', { signal })
  if (!isRecord(value) || !Array.isArray(value.items) || !value.items.every(isBooking)) {
    invalidResponse('an invalid booking list')
  }
  return value.items
}

export async function clearCancelledBookings(): Promise<number> {
  const value = await request('/api/bookings/me/clear-cancelled', { method: 'POST' })
  if (!isRecord(value) || !isNonnegativeInteger(value.hidden_count)) {
    invalidResponse('an invalid clear-tickets response')
  }
  return value.hidden_count
}

export async function cancelBooking(id: number): Promise<BookingItem> {
  return parseBooking(await request(`/api/bookings/${id}/cancel`, { method: 'POST' }))
}
