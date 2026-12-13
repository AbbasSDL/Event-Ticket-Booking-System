import { invalidResponse } from '../../services/apiError'
import { request } from '../../services/http'
import {
  isDateTime,
  isNonnegativeInteger,
  isNullableString,
  isPositiveInteger,
  isPrice,
  isRecord,
} from '../../services/validation'
import type { EventImportPreview, EventInput, EventItem } from './types'

function isEvent(value: unknown): value is EventItem {
  return (
    isRecord(value) &&
    isPositiveInteger(value.id) &&
    typeof value.event_code === 'string' &&
    typeof value.name === 'string' &&
    typeof value.venue === 'string' &&
    typeof value.category === 'string' &&
    isDateTime(value.starts_at) &&
    isPrice(value.ticket_price) &&
    isNonnegativeInteger(value.seats_available) &&
    isNullableString(value.image_url)
  )
}

function parseEvent(value: unknown): EventItem {
  if (!isEvent(value)) invalidResponse('an invalid event')
  return value
}

function parseEvents(value: unknown): EventItem[] {
  if (!isRecord(value) || !Array.isArray(value.items) || !value.items.every(isEvent)) {
    invalidResponse('an invalid event list')
  }
  return value.items
}

function isImportPreview(value: unknown): value is EventImportPreview {
  return (
    isRecord(value) &&
    isNullableString(value.name) &&
    isNullableString(value.venue) &&
    isNullableString(value.category) &&
    (value.starts_at === null || isDateTime(value.starts_at)) &&
    (value.ticket_price === null || isPrice(value.ticket_price)) &&
    isNullableString(value.image_base64) &&
    isNullableString(value.image_media_type) &&
    Array.isArray(value.warnings) &&
    value.warnings.every((warning: unknown) => typeof warning === 'string')
  )
}

export async function listEvents(signal?: AbortSignal): Promise<EventItem[]> {
  return parseEvents(await request('/api/events', { signal }))
}

export async function searchEvents(
  parameters: Partial<Pick<EventItem, 'name' | 'category'>>,
  signal?: AbortSignal,
): Promise<EventItem[]> {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(parameters)) {
    if (value?.trim()) query.set(key, value.trim())
  }
  return parseEvents(await request(`/api/events/search?${query}`, { signal }))
}

export async function createEvent(input: EventInput): Promise<EventItem> {
  return parseEvent(await request('/api/events', { method: 'POST', json: input }))
}

export async function updateEvent(
  id: number,
  input: EventInput,
  expectedSeats?: number,
): Promise<EventItem> {
  return parseEvent(
    await request(`/api/events/${id}`, {
      method: 'PUT',
      json: input,
      headers:
        expectedSeats === undefined
          ? undefined
          : { 'X-Eventide-Expected-Seats': String(expectedSeats) },
    }),
  )
}

export async function deleteEvent(id: number): Promise<void> {
  await request(`/api/events/${id}`, { method: 'DELETE' })
}

export async function importEventPreview(
  sourceUrl: string,
  signal?: AbortSignal,
): Promise<EventImportPreview> {
  const value = await request('/api/events/import-preview', {
    method: 'POST',
    json: { source_url: sourceUrl },
    signal,
    timeoutMs: 30_000,
  })
  if (!isImportPreview(value)) invalidResponse('invalid event import details')
  return value
}

export async function previewEventImage(imageUrl: string, signal?: AbortSignal): Promise<Blob> {
  const body = await request('/api/events/image-preview', {
    method: 'POST',
    json: { image_url: imageUrl },
    signal,
    timeoutMs: 30_000,
    responseType: 'blob',
  })
  if (!(body instanceof Blob)) invalidResponse('an invalid event image')
  return body
}

export async function uploadEventImage(eventId: number, image: File): Promise<EventItem> {
  return parseEvent(
    await request(`/api/events/${eventId}/image`, {
      method: 'PUT',
      body: image,
      contentType: image.type,
      errorMessage: 'The event image could not be uploaded.',
    }),
  )
}
