import Button from '../../components/ui/Button'
import { formatDateTime, formatMoney } from '../../utils/format'
import type { BookingItem } from './types'

interface TicketCardProps {
  booking: BookingItem
  busy: boolean
  now: number
  onCancel: (booking: BookingItem) => void
}

export default function TicketCard({ booking, busy, now, onCancel }: TicketCardProps) {
  const confirmed = booking.status === 'confirmed'
  const started = Date.parse(booking.event.starts_at) <= now

  return (
    <article className="glass-card min-w-0 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-ink-muted">
            {booking.event.event_code}
          </p>
          <h2 className="mt-2 text-xl font-semibold">{booking.event.name}</h2>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${confirmed ? 'bg-success/10 text-success' : 'bg-ink-muted/10 text-ink-muted'}`}
        >
          {confirmed ? 'Confirmed' : 'Cancelled'}
        </span>
      </div>
      <p className="mt-3 text-sm wrap-anywhere text-ink-muted">
        {booking.event.venue} ·{' '}
        <time dateTime={booking.event.starts_at}>{formatDateTime(booking.event.starts_at)}</time>
      </p>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-border/70 pt-4">
        <div>
          <p className="font-medium">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </p>
          <p className="mt-1 text-sm text-ink-muted">Total {formatMoney(booking.total_price)}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Demo payment: {booking.payment_method === 'demo_upi' ? 'UPI' : 'Card'}
          </p>
        </div>
        {confirmed &&
          (started ? (
            <p className="text-sm text-ink-muted">Cancellation closed</p>
          ) : (
            <Button
              aria-label={`Cancel ticket for ${booking.event.name}`}
              className="px-4 py-2 text-sm"
              disabled={busy}
              onClick={() => onCancel(booking)}
              variant="danger"
            >
              Cancel booking
            </Button>
          ))}
      </div>
    </article>
  )
}
