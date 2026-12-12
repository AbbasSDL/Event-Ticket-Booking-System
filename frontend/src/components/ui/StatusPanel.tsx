import Button from './Button'

type StatusPanelProps =
  | { type: 'empty' | 'loading'; message: string }
  | { type: 'error'; message: string; onRetry: () => void }

export default function StatusPanel(props: StatusPanelProps) {
  if (props.type === 'loading') {
    return (
      <p className="py-8 text-center text-ink-muted" role="status">
        {props.message}
      </p>
    )
  }
  return (
    <div className="glass-card rounded-3xl px-6 py-10 text-center text-ink-muted">
      <p role={props.type === 'error' ? 'alert' : 'status'}>{props.message}</p>
      {props.type === 'error' && (
        <Button className="mt-4 px-4 py-2 text-sm" onClick={props.onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}
