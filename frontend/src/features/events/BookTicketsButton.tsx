import Button from '../../components/ui/Button'
import type { EventItem } from './types'

interface BookTicketsButtonProps {
  event: EventItem
  busy: boolean
  now: number
  featured?: boolean
  onBook: (event: EventItem) => void
}

export default function BookTicketsButton({
  event,
  busy,
  featured,
  now,
  onBook,
}: BookTicketsButtonProps) {
  const started = Date.parse(event.starts_at) <= now
  const status = started ? 'Event started' : event.seats_available < 1 ? 'Sold out' : null
  return (
    <Button
      aria-label={status ? `${status}: ${event.name}` : `Choose tickets for ${event.name}`}
      className={featured ? 'mt-6 px-6 py-3 text-sm' : 'px-5 py-2.5 text-sm'}
      disabled={busy || status !== null}
      onClick={() => onBook(event)}
      variant="primary"
    >
      {status ?? 'Choose tickets'}
    </Button>
  )
}
