import type { ReactNode } from 'react'
import StatusPanel from '../../components/ui/StatusPanel'
import EventCard from './EventCard'
import type { EventItem } from './types'

interface EventListProps {
  events: EventItem[]
  isLoading: boolean
  error: string
  onRetry: () => void
  renderActions: (event: EventItem) => ReactNode
  admin?: boolean
}

export default function EventList({
  events,
  isLoading,
  error,
  onRetry,
  renderActions,
  admin,
}: EventListProps) {
  return (
    <section aria-busy={isLoading} aria-label="Events" className="min-w-0">
      {admin && <h2 className="mb-4 text-xl font-semibold">Events</h2>}
      {isLoading && !events.length && <StatusPanel message="Loading events…" type="loading" />}
      {!isLoading && error && <StatusPanel message={error} onRetry={onRetry} type="error" />}
      {!isLoading && !error && !events.length && (
        <StatusPanel message="No events found." type="empty" />
      )}
      {events.length > 0 && (
        <div
          className={`grid gap-5 ${admin ? 'md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-3'}`}
        >
          {events.map((event) => (
            <EventCard
              actions={renderActions(event)}
              event={event}
              heading={admin ? 'h3' : 'h2'}
              key={event.id}
            />
          ))}
        </div>
      )}
    </section>
  )
}
