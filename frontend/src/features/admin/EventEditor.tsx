import Button from '../../components/ui/Button'
import { InputField } from '../../components/ui/Fields'
import { ticketCurrency } from '../../utils/format'
import EventImageField from './EventImageField'
import EventImportFields from './EventImportFields'
import { EVENT_TEXT_FIELDS } from './eventForm'
import type { useEventEditor } from './useEventEditor'

type Editor = ReturnType<typeof useEventEditor>

export default function EventEditor({ editor }: { editor: Editor }) {
  const { event, draft, errors, isPending, action, newSeatCount, changeField } = editor

  return (
    <section
      aria-labelledby="event-editor-heading"
      className="glass-card min-w-0 rounded-3xl p-6 sm:p-8"
      id="event-editor"
      tabIndex={-1}
    >
      <h2 className="mb-6 text-xl font-semibold" id="event-editor-heading">
        {event ? 'Edit event' : 'Create event'}
      </h2>
      <form
        className="space-y-4"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault()
          editor.save()
        }}
      >
        <fieldset className="min-w-0 space-y-4" disabled={isPending}>
          <EventImportFields
            error={editor.sourceError}
            importing={action === 'import'}
            onChange={editor.changeSourceUrl}
            onImport={editor.importLink}
            url={editor.sourceUrl}
          />
          {EVENT_TEXT_FIELDS.map(({ name, label, maxLength }) => (
            <InputField
              density="compact"
              error={errors[name]}
              id={name}
              key={name}
              label={label}
              maxLength={maxLength}
              name={name}
              onChange={(input) => changeField(name, input.target.value)}
              required
              value={draft[name]}
            />
          ))}
          <InputField
            density="compact"
            error={errors.starts_at}
            id="starts_at"
            label="Starts at"
            name="starts_at"
            onChange={(input) => changeField('starts_at', input.target.value)}
            required
            type="datetime-local"
            value={draft.starts_at}
          />
          <InputField
            density="compact"
            error={errors.ticket_price}
            id="ticket_price"
            inputMode="decimal"
            label={`Ticket price (${ticketCurrency})`}
            min={0}
            name="ticket_price"
            onChange={(input) => changeField('ticket_price', input.target.value)}
            required
            step="0.01"
            type="number"
            value={draft.ticket_price}
          />
          <InputField
            density="compact"
            error={errors.seats_available}
            id="seats_available"
            inputMode="numeric"
            label="Seats available"
            name="seats_available"
            onChange={({ currentTarget }) => {
              if (!currentTarget.validity.patternMismatch)
                changeField('seats_available', currentTarget.value)
            }}
            pattern={event ? '[0-9]+' : '[0-9]*[1-9][0-9]*'}
            required
            type="text"
            value={draft.seats_available}
          />
          {newSeatCount !== null && (
            <p className="text-sm text-ink-muted" role="status">
              The event now has {newSeatCount} seats available. Review your seat count.
              <Button className="mt-2 block px-4 py-2" onClick={editor.acceptSeatCount}>
                Continue with my edits
              </Button>
            </p>
          )}
          <EventImageField
            imageUrl={editor.previewUrl || event?.image_url || null}
            error={editor.imageError}
            file={editor.file}
            inputKey={editor.inputKey}
            link={editor.imageLink}
            linkError={editor.imageLinkError}
            loadingLink={action === 'preview-image'}
            name={draft.name}
            onChangeLink={editor.changeImageLink}
            onClear={editor.clearImage}
            onPreviewLink={editor.previewImageLink}
            onSelect={editor.selectFile}
          />
        </fieldset>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button
            className="px-6 py-3"
            disabled={isPending || Boolean(editor.imageError) || newSeatCount !== null}
            type="submit"
            variant="primary"
          >
            {action === 'save' ? 'Saving…' : event ? 'Save changes' : 'Create event'}
          </Button>
          {event && (
            <Button className="px-5 py-3" disabled={isPending} onClick={() => editor.reset()}>
              Cancel edit
            </Button>
          )}
        </div>
      </form>
    </section>
  )
}
