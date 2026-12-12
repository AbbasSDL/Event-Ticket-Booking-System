export interface EventItem {
  id: number
  event_code: string
  name: string
  venue: string
  category: string
  starts_at: string
  ticket_price: string | number
  seats_available: number
  image_url: string | null
}

export interface EventInput {
  event_code: string
  name: string
  venue: string
  category: string
  starts_at: string
  ticket_price: string
  seats_available: number
}

export interface EventImportPreview {
  name: string | null
  venue: string | null
  category: string | null
  starts_at: string | null
  ticket_price: string | number | null
  image_base64: string | null
  image_media_type: string | null
  warnings: string[]
}
