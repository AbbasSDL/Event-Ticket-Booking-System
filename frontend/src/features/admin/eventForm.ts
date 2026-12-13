import { formatMoney, toLocalDateTime } from '../../utils/format'
import type { EventImportPreview, EventInput, EventItem } from '../events/types'

export type EventDraft = Omit<EventInput, 'seats_available'> & { seats_available: string }
type EventFormErrors = Partial<Record<keyof EventDraft, string>>
type EventValidation =
  { valid: true; input: EventInput } | { valid: false; errors: EventFormErrors }

export const EMPTY_EVENT: EventDraft = {
  event_code: '',
  name: '',
  venue: '',
  category: '',
  starts_at: '',
  ticket_price: '',
  seats_available: '',
}

export const EVENT_TEXT_FIELDS = [
  { name: 'event_code', label: 'Event code', maxLength: 50 },
  { name: 'name', label: 'Event name', maxLength: 200 },
  { name: 'venue', label: 'Venue', maxLength: 200 },
  { name: 'category', label: 'Category', maxLength: 50 },
] as const

const MAX_EVENT_SEATS = 2_147_483_647
const MAX_TICKET_PRICE = 99_999_999.99

export function toEventDraft(event: EventItem): EventDraft {
  return {
    event_code: event.event_code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    starts_at: toLocalDateTime(event.starts_at),
    ticket_price: String(event.ticket_price),
    seats_available: String(event.seats_available),
  }
}

export function validateEvent(draft: EventDraft, editing = false): EventValidation {
  const errors: EventFormErrors = {}
  for (const field of EVENT_TEXT_FIELDS) {
    const value = draft[field.name].trim()
    if (!value) errors[field.name] = `Enter the ${field.label.toLowerCase()}.`
    else if (value.length > field.maxLength)
      errors[field.name] = `Use ${field.maxLength} characters or fewer.`
  }
  const date = new Date(draft.starts_at)
  if (!Number.isFinite(date.getTime())) errors.starts_at = 'Enter a valid start date and time.'
  const price = draft.ticket_price.trim()
  if (!/^(?:\d+(?:\.\d{1,2})?|\.\d{1,2})$/.test(price) || Number(price) > MAX_TICKET_PRICE) {
    errors.ticket_price = `Enter a price from ${formatMoney(0)} to ${formatMoney(MAX_TICKET_PRICE)} with up to two decimal places.`
  }
  const seats = Number(draft.seats_available)
  const minimumSeats = editing ? 0 : 1
  if (
    !/^\d+$/.test(draft.seats_available) ||
    !Number.isSafeInteger(seats) ||
    seats < minimumSeats ||
    seats > MAX_EVENT_SEATS
  ) {
    errors.seats_available = `Enter a whole number of available seats from ${minimumSeats} to ${MAX_EVENT_SEATS.toLocaleString('en-IN')}.`
  }
  if (Object.keys(errors).length) return { valid: false, errors }

  return {
    valid: true,
    input: {
      event_code: draft.event_code.trim(),
      name: draft.name.trim(),
      venue: draft.venue.trim(),
      category: draft.category.trim(),
      starts_at: date.toISOString(),
      ticket_price: price,
      seats_available: seats,
    },
  }
}

function suggestedEventCode(name: string) {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 50)
}

export function applyImport(draft: EventDraft, imported: EventImportPreview): EventDraft {
  return {
    ...draft,
    event_code: draft.event_code || (imported.name ? suggestedEventCode(imported.name) : ''),
    name: imported.name ?? draft.name,
    venue: imported.venue ?? draft.venue,
    category: imported.category ?? draft.category,
    starts_at: imported.starts_at ? toLocalDateTime(imported.starts_at) : draft.starts_at,
    ticket_price:
      imported.ticket_price === null ? draft.ticket_price : String(imported.ticket_price),
  }
}
