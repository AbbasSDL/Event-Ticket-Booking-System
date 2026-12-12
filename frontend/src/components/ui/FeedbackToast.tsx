import { useEffect } from 'react'
import { createPortal } from 'react-dom'


interface FeedbackToastProps {
  type: 'error' | 'success'
  message: string
  onDismiss: () => void
  action?: { label: string; onClick: () => void }
}

export default function FeedbackToast({ type, message, onDismiss, action }: FeedbackToastProps) {
  useEffect(() => {
  const timer = setTimeout(() => {
    onDismiss()
  }, type === 'error' ? 5000 : 3000)

  return () => clearTimeout(timer)
}, [onDismiss, message, type])
  return createPortal(
    <div className="eventide-toast-region pointer-events-none fixed inset-x-0 top-4 z-[100] flex justify-center px-4">
      <div
        aria-atomic="true"
        className={`eventide-feedback-toast flex w-full max-w-md items-start gap-3 rounded-3xl border bg-surface px-5 py-4 text-ink shadow-2xl ${
          type === 'error' ? 'border-error/30' : 'border-success/30'
        }`}
        role={type === 'error' ? 'alert' : 'status'}
      >
        <span
          aria-hidden="true"
          className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-full ${
            type === 'error' ? 'bg-error/10 text-error' : 'bg-success/10 text-success'
          }`}
        >
          {type === 'error' ? (
            <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
              <path
                d="M12 8v5m0 3h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3l-7.5-13.1a2 2 0 0 0-3.4 0Z"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="1.8"
              />
            </svg>
          ) : (
            <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
              <path
                d="m5 12 4 4L19 6"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            </svg>
          )}
        </span>
        <div className="min-w-0 flex-1 pt-1.5 text-sm leading-5">
          <p className="wrap-anywhere">{message}</p>
          {action && (
            <button
              className="pointer-events-auto mt-1 min-h-7 rounded-md px-1 font-semibold underline underline-offset-4"
              onClick={action.onClick}
              type="button"
            >
              {action.label}
            </button>
          )}
        </div>
        <button
          aria-label="Dismiss notification"
          className="pointer-events-auto ml-auto -mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-primary-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          onClick={onDismiss}
          type="button"
        >
          <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
            <path
              d="m7 7 10 10M17 7 7 17"
              stroke="currentColor"
              strokeLinecap="round"
              strokeWidth="1.8"
            />
          </svg>
        </button>
      </div>
    </div>,
    document.body,
  )
}
