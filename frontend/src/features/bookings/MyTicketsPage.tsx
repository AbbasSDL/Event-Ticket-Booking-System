import { useMemo, useState } from 'react'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import FeedbackToast from '../../components/ui/FeedbackToast'
import StatusPanel from '../../components/ui/StatusPanel'
import { useNextEventStart } from '../../hooks/useNextEventStart'
import { useResource } from '../../hooks/useResource'
import { useSubmission } from '../../hooks/useSubmission'
import { ApiError, errorMessage } from '../../services/apiError'
import { cancelBooking, clearCancelledBookings, listMyBookings } from './api'
import TicketCard from './TicketCard'
import type { BookingItem } from './types'

const EMPTY_BOOKINGS: BookingItem[] = []
type TicketAction = { type: 'cancel'; booking: BookingItem } | { type: 'clear' }

export default function MyTicketsPage() {
  const {
    data: bookings,
    error,
    isLoading,
    refresh,
    updateData,
  } = useResource(listMyBookings, EMPTY_BOOKINGS)
  const dates = useMemo(() => bookings.map((booking) => booking.event), [bookings])
  const now = useNextEventStart(dates)
  const { isPending, submit } = useSubmission()
  const [action, setAction] = useState<TicketAction | null>(null)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  function askForConfirmation(next: TicketAction) {
    setNotice('')
    setActionError('')
    setAction(next)
  }

  function confirm() {
    if (!action) return
    void submit(async () => {
      setActionError('')
      try {
        if (action.type === 'cancel') {
          const updated = await cancelBooking(action.booking.id)
          updateData((current) =>
            current.map((booking) => (booking.id === updated.id ? updated : booking)),
          )
          setNotice('Booking cancelled.')
        } else {
          const count = await clearCancelledBookings()
          // Use the server list so a concurrent cancellation is never hidden by client inference.
          await refresh()
          setNotice(
            count === 1
              ? '1 cancelled ticket hidden from your list.'
              : `${count} cancelled tickets hidden from your list.`,
          )
        }
        setAction(null)
      } catch (error) {
        setActionError(errorMessage(error))
        if (error instanceof ApiError && (error.status === 409 || error.status === 404))
          await refresh()
      }
    })
  }

  return (
    <section aria-labelledby="tickets-heading">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            Your bookings
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl" id="tickets-heading">
            My Tickets
          </h1>
        </div>
        {bookings.some((booking) => booking.status === 'cancelled') && (
          <Button
            className="px-4 py-2 text-sm"
            disabled={isPending || isLoading}
            onClick={() => askForConfirmation({ type: 'clear' })}
          >
            Clear cancelled tickets
          </Button>
        )}
      </div>
      {isLoading && <StatusPanel message="Loading your tickets…" type="loading" />}
      {!isLoading && error && (
        <StatusPanel message={error} onRetry={() => void refresh()} type="error" />
      )}
      {!isLoading && !error && !bookings.length && (
        <StatusPanel message="You do not have any tickets yet." type="empty" />
      )}
      {!isLoading && bookings.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {bookings.map((booking) => (
            <TicketCard
              booking={booking}
              busy={isPending}
              key={booking.id}
              now={now}
              onCancel={(item) => askForConfirmation({ type: 'cancel', booking: item })}
            />
          ))}
        </div>
      )}
      {notice && <FeedbackToast message={notice} onDismiss={() => setNotice('')} type="success" />}
      {action && (
        <ConfirmDialog
          confirmLabel={
            action.type === 'cancel' ? 'Confirm cancellation' : 'Hide cancelled tickets'
          }
          description={
            action.type === 'cancel'
              ? 'This releases your booked seats. The cancelled booking stays in your ticket history.'
              : 'Cancelled bookings will be hidden from My Tickets. Confirmed tickets and booking records are kept.'
          }
          error={actionError}
          onClose={() => setAction(null)}
          onConfirm={confirm}
          pending={isPending}
          title={
            action.type === 'cancel'
              ? `Cancel booking for ${action.booking.event.name}?`
              : 'Clear cancelled tickets?'
          }
        />
      )}
    </section>
  )
}
