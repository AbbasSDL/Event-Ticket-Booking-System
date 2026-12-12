import type { EventItem } from '../events/types'

export type DemoPaymentMethod = 'demo_card' | 'demo_upi'

export interface BookingItem {
  id: number
  event_id: number
  tickets: number
  total_price: string | number
  payment_method: DemoPaymentMethod
  booked_at: string
  status: 'confirmed' | 'cancelled'
  event: Pick<EventItem, 'id' | 'event_code' | 'name' | 'venue' | 'starts_at'>
}
