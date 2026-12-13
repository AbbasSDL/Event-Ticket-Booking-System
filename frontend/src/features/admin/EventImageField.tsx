import Button from '../../components/ui/Button'
import { InputField } from '../../components/ui/Fields'
import { EVENT_IMAGE_ACCEPT } from './eventImage'

interface EventImageFieldProps {
  file: File | null
  imageUrl: string | null
  name: string
  error: string
  inputKey: number
  link: string
  linkError: string
  loadingLink: boolean
  onChangeLink: (url: string) => void
  onPreviewLink: () => void
  onSelect: (file: File | null) => boolean
  onClear: () => void
}

export default function EventImageField({
  file,
  imageUrl,
  name,
  error,
  inputKey,
  link,
  linkError,
  loadingLink,
  onChangeLink,
  onPreviewLink,
  onSelect,
  onClear,
}: EventImageFieldProps) {
  return (
    <section
      aria-labelledby="event-media-heading"
      className="min-w-0 space-y-3 rounded-2xl border border-dashed border-border bg-surface/40 p-4"
    >
      <div>
        <h3 className="font-semibold" id="event-media-heading">
          Event media
        </h3>
        <p className="mt-1 text-xs leading-5 text-ink-muted">
          Optional. Upload a file or paste a direct link to a JPEG, PNG, or WebP image up to 5 MB.
        </p>
      </div>
      <label className="block text-sm font-medium" htmlFor="event-image">
        Upload event image
      </label>
      <input
        accept={EVENT_IMAGE_ACCEPT}
        aria-describedby={error ? 'event-image-error' : undefined}
        aria-invalid={error ? true : undefined}
        className="block w-full min-w-0 text-sm text-ink-muted file:mr-3 file:rounded-full file:border-0 file:bg-primary-tint file:px-4 file:py-2 file:font-semibold file:text-primary hover:file:brightness-95"
        id="event-image"
        key={inputKey}
        onChange={(event) => {
          if (!onSelect(event.target.files?.[0] ?? null)) event.target.value = ''
        }}
        type="file"
      />
      {error && (
        <p className="text-sm text-error" id="event-image-error" role="alert">
          {error}
        </p>
      )}
      <InputField
        autoComplete="url"
        density="compact"
        error={linkError}
        id="event-image-url"
        label="Image URL"
        maxLength={2048}
        onChange={(event) => onChangeLink(event.target.value)}
        placeholder="https://example.com/poster.jpg"
        type="url"
        value={link}
      />
      <Button className="px-3 py-1.5 text-xs" disabled={!link.trim()} onClick={onPreviewLink}>
        {loadingLink ? 'Loading image…' : 'Preview image'}
      </Button>
      {file && <p className="text-xs wrap-anywhere text-ink-muted">Selected: {file.name}</p>}
      {(file || error) && (
        <Button className="px-3 py-1.5 text-xs" onClick={onClear}>
          Clear image selection
        </Button>
      )}
      {imageUrl && (
        <div className="relative aspect-video overflow-hidden rounded-xl bg-neutral-900">
          <img
            alt={`Preview of ${name || 'event image'}`}
            className="h-full w-full object-cover"
            decoding="async"
            src={imageUrl}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/50 via-transparent to-white/10 dark:from-black/75 dark:via-black/10 dark:to-black/10"
          />
        </div>
      )}
    </section>
  )
}
