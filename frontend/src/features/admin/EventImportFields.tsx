import Button from '../../components/ui/Button'
import { InputField } from '../../components/ui/Fields'

interface EventImportFieldsProps {
  url: string
  error: string
  importing: boolean
  onImport: () => void
  onChange: (url: string) => void
}

export default function EventImportFields({
  url,
  error,
  importing,
  onImport,
  onChange,
}: EventImportFieldsProps) {
  return (
    <section
      aria-labelledby="event-link-heading"
      className="min-w-0 space-y-3 rounded-2xl border border-border bg-surface/40 p-4"
    >
      <div>
        <h3 className="font-semibold" id="event-link-heading">
          Import from an event link
        </h3>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          Paste a public event page to fill in details and import its image when available. Event
          code is suggested. Enter seat capacity and review everything before saving.
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end">
        <div className="min-w-0 flex-1">
          <InputField
            autoComplete="url"
            density="compact"
            error={error}
            id="event-source-url"
            label="Event page link"
            maxLength={2048}
            onChange={(event) => onChange(event.target.value)}
            placeholder="https://example.com/events/…"
            type="url"
            value={url}
          />
        </div>
        <Button className="min-h-11 shrink-0 px-4 py-2.5 text-sm" onClick={onImport}>
          {importing ? 'Importing…' : 'Import details'}
        </Button>
      </div>
    </section>
  )
}
