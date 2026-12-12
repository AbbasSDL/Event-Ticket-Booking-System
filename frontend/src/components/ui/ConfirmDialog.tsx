import { useId } from 'react'
import Button from './Button'
import Dialog from './Dialog'

interface ConfirmDialogProps {
  title: string
  description: string
  confirmLabel: string
  error: string
  pending: boolean
  onConfirm: () => void
  onClose: () => void
}

export default function ConfirmDialog({
  title,
  description,
  confirmLabel,
  error,
  pending,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <Dialog describedBy={descriptionId} labelledBy={titleId} onClose={onClose} pending={pending}>
      <h2 className="text-2xl font-semibold tracking-tight wrap-anywhere" id={titleId}>
        {title}
      </h2>
      <p className="mt-3 text-sm leading-6 text-ink-muted" id={descriptionId}>
        {description}
      </p>
      {error && (
        <p className="mt-4 text-sm text-error" role="alert">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <Button
          className="px-5 py-2.5 text-sm"
          data-initial-focus
          disabled={pending}
          onClick={onClose}
        >
          Go back
        </Button>
        <Button
          className="px-5 py-2.5 text-sm"
          disabled={pending}
          onClick={onConfirm}
          variant="danger"
        >
          {pending ? 'Working…' : confirmLabel}
        </Button>
      </div>
      {pending && (
        <p className="sr-only" role="status">
          Please wait for this action to finish.
        </p>
      )}
    </Dialog>
  )
}
