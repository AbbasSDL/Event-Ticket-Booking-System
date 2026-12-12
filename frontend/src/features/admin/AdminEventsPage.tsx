import { useState } from 'react'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import FeedbackToast from '../../components/ui/FeedbackToast'
import { useSubmission } from '../../hooks/useSubmission'
import { errorMessage } from '../../services/apiError'
import { deleteEvent } from '../events/api'
import EventList from '../events/EventList'
import type { EventItem } from '../events/types'
import { useEvents } from '../events/useEvents'
import EventEditor from './EventEditor'
import { useEventEditor } from './useEventEditor'

export default function AdminEventsPage() {
  const { data: events, isLoading, error, refresh } = useEvents()
  const [feedback, setFeedback] = useState<{ message: string; type: 'success' | 'error' } | null>(
    null,
  )
  const [deleting, setDeleting] = useState<EventItem | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const { isPending, submit } = useSubmission()
  const editor = useEventEditor({
    refreshEvents: refresh,
    onFeedback: (message, type) => setFeedback({ message, type }),
  })

  function confirmDelete() {
    if (!deleting) return
    void submit(async () => {
      setDeleteError('')
      try {
        await deleteEvent(deleting.id)
        if (editor.event?.id === deleting.id) editor.reset()
        setDeleting(null)
        setFeedback({ message: `${deleting.name} deleted.`, type: 'success' })
        await refresh()
      } catch (error) {
        setDeleteError(errorMessage(error))
      }
    })
  }

  return (
    <>
      <section className="mb-9">
        <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
          Organizer workspace
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Event management</h1>
        <p className="mt-3 max-w-2xl text-ink-muted">
          Create events and keep event details up to date.
        </p>
      </section>
      {feedback && <FeedbackToast {...feedback} onDismiss={() => setFeedback(null)} />}
      <div className="grid min-w-0 grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.2fr)]">
        <EventEditor editor={editor} />
        <EventList
          admin
          error={error}
          events={events}
          isLoading={isLoading}
          onRetry={() => void refresh()}
          renderActions={(event) => (
            <div className="flex flex-wrap gap-2">
              <Button
                aria-label={`Edit ${event.name}`}
                className="px-4 py-2 text-sm"
                disabled={editor.isPending || isPending}
                onClick={() => {
                  editor.reset(event)
                  setFeedback(null)
                  const form = document.getElementById('event-editor')
                  form?.focus()
                  form?.scrollIntoView?.({ block: 'start' })
                }}
              >
                Edit
              </Button>
              <Button
                aria-label={`Delete ${event.name}`}
                className="px-4 py-2 text-sm"
                disabled={editor.isPending || isPending}
                onClick={() => {
                  setFeedback(null)
                  setDeleteError('')
                  setDeleting(event)
                }}
                variant="danger"
              >
                Delete
              </Button>
            </div>
          )}
        />
      </div>
      {deleting && (
        <ConfirmDialog
          confirmLabel="Delete event"
          description="This removes the event from discovery and cancels its confirmed bookings. Booking records remain in ticket history."
          error={deleteError}
          onClose={() => setDeleting(null)}
          onConfirm={confirmDelete}
          pending={isPending}
          title={`Delete ${deleting.name}?`}
        />
      )}
    </>
  )
}
