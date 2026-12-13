import { isRecord } from './validation'

type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number

  constructor(message: string, kind: ApiErrorKind, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
  }
}

export function invalidResponse(description: string): never {
  throw new ApiError(`The server returned ${description}.`, 'invalid-response')
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

// Only expose messages from the application's public error contract.
const PUBLIC_ERRORS = new Set([
  'Invalid email or password',
  'An account with this email already exists',
  'Phone number is required for user profiles',
  'Admin access required',
  'An event with this code already exists',
  'Event not found',
  'Event is no longer available for booking',
  'Event has already started',
  'Not enough seats available',
  'The ticket price has changed.',
  'Choose a valid number of tickets.',
  'The number of seats exceeds the supported capacity.',
  'Seat inventory could not be restored. Contact the event organizer.',
  'Booking not found',
  'You may only cancel your own bookings',
  'Booking has already been cancelled',
  'Event images must be 5 MB or smaller.',
  'Upload a JPEG, PNG, or WebP image.',
  'The uploaded file is not a supported image.',
  'The image could not be downloaded. Check that the link is public and the image is 5 MB or smaller.',
  'The link must point to a JPEG, PNG, or WebP image.',
  'Enter a valid public event page URL.',
  'Only public HTTP or HTTPS event page links are supported.',
  'Event links must use the standard HTTP or HTTPS port.',
  'The event page host could not be resolved.',
  'Event links must resolve only to public internet addresses.',
  'The event page has too many redirects.',
  'The event page response is too large.',
  'The event page returned an invalid response size.',
  'The event page could not be downloaded.',
  'Compressed event page responses are not supported.',
  'The link must point to a public HTML event page.',
  'No event details were found on that page.',
  'Available seats changed while you were editing. Reload the event and try again.',
  'The booking total exceeds the supported amount. Choose fewer tickets.',
  'start_date must be on or before end_date',
  'min_price cannot exceed max_price',
])

const FIELD_LABELS = new Map([
  ['email', 'email address'],
  ['password', 'password'],
  ['full_name', 'full name'],
  ['phone_number', 'phone number'],
  ['gender', 'gender'],
  ['address', 'address'],
  ['event_code', 'event code'],
  ['name', 'event name'],
  ['venue', 'venue'],
  ['category', 'category'],
  ['starts_at', 'start date and time'],
  ['ticket_price', 'ticket price'],
  ['seats_available', 'available seats'],
  ['source_url', 'event page link'],
  ['image_url', 'image URL'],
  ['tickets', 'ticket quantity'],
  ['seats', 'number of seats'],
])

function validationMessage(detail: unknown): string {
  if (!Array.isArray(detail)) return 'Check the information you entered and try again.'
  const fields = new Set<string>()
  for (const item of detail) {
    if (!isRecord(item) || !Array.isArray(item.loc)) continue
    const field: unknown = item.loc[1]
    const label = typeof field === 'string' ? FIELD_LABELS.get(field) : undefined
    if (label) fields.add(label)
  }
  return fields.size
    ? `Check these fields and try again: ${[...fields].join(', ')}.`
    : 'Check the information you entered and try again.'
}

export function httpError(status: number, body: unknown, fallback: string): ApiError {
  const detail = isRecord(body) ? body.detail : undefined
  let message = fallback
  if (status >= 500) message = 'The server is unavailable. Please try again shortly.'
  else if (status === 429) message = 'Too many requests. Wait a moment and try again.'
  else if (
    typeof detail === 'string' &&
    (PUBLIC_ERRORS.has(detail) || /^The event page returned HTTP [1-5][0-9]{2}\.$/.test(detail))
  )
    message = detail
  else if (status === 422) message = validationMessage(detail)
  else if (status === 403) message = 'You do not have access to this action.'

  return new ApiError(message, 'http', status)
}
