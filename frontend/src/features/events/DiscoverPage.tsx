import { useMemo, useState } from 'react'
import { useNextEventStart } from '../../hooks/useNextEventStart'
import FeedbackToast from '../../components/ui/FeedbackToast'
import BookingCheckout from '../bookings/BookingCheckout'
import type { BookingItem } from '../bookings/types'
import { useCheckout } from '../bookings/useCheckout'
import BookTicketsButton from './BookTicketsButton'
import EventFilters from './EventFilters'
import EventList from './EventList'
import FeaturedCarousel from './FeaturedCarousel'
import type { useEventFilters } from './useEventFilters'
import { useEvents } from './useEvents'

interface DiscoverPageProps {
  search: ReturnType<typeof useEventFilters>
  onOpenTickets: () => void
}

export default function DiscoverPage({ search, onOpenTickets }: DiscoverPageProps) {
  const { filters, draft, setDraft, changeCategory, search: applySearch, clear } = search
  const { data: events, isLoading, error, refresh } = useEvents(filters.name, filters.category)
  const now = useNextEventStart(events)
  const [confirmation, setConfirmation] = useState<BookingItem | null>(null)
  const { checkout, isPending, open, close, update, confirm } = useCheckout({
    onBooked: setConfirmation,
    refreshEvents: refresh,
  })
  // Keep the carousel timer stable when checkout or form fields render.
  const featured = useMemo(
    () => [...events].sort((left, right) => right.id - left.id).slice(0, 5),
    [events],
  )

  function submitSearch() {
    setConfirmation(null)
    if (filters.name === draft.trim()) void refresh()
    else applySearch()
  }

  return (
    <div className="space-y-9">
      {confirmation && (
        <FeedbackToast
          action={{ label: 'View My Tickets', onClick: onOpenTickets }}
          message={`Demo payment approved. ${confirmation.tickets} ${confirmation.tickets === 1 ? 'ticket' : 'tickets'} booked for ${confirmation.event.name}.`}
          onDismiss={() => setConfirmation(null)}
          type="success"
        />
      )}
      {featured.length > 0 && (
        <FeaturedCarousel
          busy={isPending || isLoading}
          checkoutOpen={checkout !== null}
          events={featured}
          now={now}
          onBook={open}
        />
      )}
      <section aria-labelledby="upcoming-heading" id="upcoming-events" tabIndex={-1}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-ink-muted">
              Find your next experience
            </p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl" id="upcoming-heading">
              Nearby &amp; upcoming events
            </h1>
          </div>
          <span className="text-sm text-ink-muted">
            {events.length} {events.length === 1 ? 'event' : 'events'}
          </span>
        </div>
        <EventFilters
          category={filters.category}
          draft={draft}
          onCategoryChange={(category) => {
            setConfirmation(null)
            if (category === filters.category && draft.trim() === filters.name) void refresh()
            else changeCategory(category)
          }}
          onClear={clear}
          onDraftChange={setDraft}
          onSearch={submitSearch}
        />
        <EventList
          error={error}
          events={events}
          isLoading={isLoading}
          onRetry={() => void refresh()}
          renderActions={(event) => (
            <BookTicketsButton
              busy={isPending || isLoading}
              event={event}
              now={now}
              onBook={open}
            />
          )}
        />
      </section>
      {checkout && (
        <BookingCheckout
          {...checkout}
          now={now}
          onChange={update}
          onClose={close}
          onConfirm={confirm}
          pending={isPending}
        />
      )}
    </div>
  )
}
