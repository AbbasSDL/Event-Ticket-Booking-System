import type { FormEvent } from 'react'
import Button from '../../components/ui/Button'
import Dialog from '../../components/ui/Dialog'
import { InputField, SelectField } from '../../components/ui/Fields'
import { formatMoney } from '../../utils/format'
import type { EventItem } from '../events/types'
import { checkoutQuote } from './checkoutQuote'
import type { DemoPaymentMethod } from './types'

interface BookingCheckoutProps {
  event: EventItem
  quantity: string
  paymentMethod: DemoPaymentMethod
  error: string
  blocked: boolean
  pending: boolean
  now: number
  onChange: (fields: { quantity?: string; paymentMethod?: DemoPaymentMethod }) => void
  onClose: () => void
  onConfirm: () => void
}

export default function BookingCheckout({
  event,
  quantity,
  paymentMethod,
  error,
  blocked,
  pending,
  now,
  onChange,
  onClose,
  onConfirm,
}: BookingCheckoutProps) {
  const available = Date.parse(event.starts_at) > now ? event.seats_available : 0
  const quote = checkoutQuote(quantity, event.ticket_price, available)

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    if (quote.valid && !blocked && !pending) onConfirm()
  }

  return (
    <Dialog
      describedBy="checkout-details"
      labelledBy="checkout-heading"
      onClose={onClose}
      pending={pending}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 wrap-anywhere">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary">
            Ticket checkout
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight" id="checkout-heading">
            {event.name}
          </h2>
          <p className="mt-1 text-sm text-ink-muted" id="checkout-details">
            {event.venue} ·{' '}
            {available > 0
              ? `${available} ${available === 1 ? 'seat' : 'seats'} remaining`
              : 'Tickets unavailable'}
          </p>
        </div>
        <Button
          aria-label="Close checkout"
          className="min-h-9 px-3 py-1.5 text-sm text-ink-muted"
          disabled={pending}
          onClick={onClose}
        >
          Close
        </Button>
      </div>
      <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
        <fieldset className="min-w-0 space-y-5" disabled={pending || blocked || available < 1}>
          <InputField
            data-initial-focus
            error={!quote.valid && available > 0 ? quote.error : undefined}
            id="ticket-quantity"
            inputMode="numeric"
            label="Number of tickets"
            onChange={({ currentTarget }) => {
              if (!currentTarget.validity.patternMismatch)
                onChange({ quantity: currentTarget.value })
            }}
            pattern="[0-9]*[1-9][0-9]*"
            required
            type="text"
            value={quantity}
          />
          <SelectField
            id="demo-payment-method"
            label="Payment method"
            onChange={(input) => {
              const method = input.target.value
              if (method === 'demo_card' || method === 'demo_upi')
                onChange({ paymentMethod: method })
            }}
            value={paymentMethod}
          >
            <option value="demo_card">Card (demo)</option>
            <option value="demo_upi">UPI (demo)</option>
          </SelectField>
        </fieldset>
        <div className="rounded-2xl border border-border bg-surface/70 p-4">
          <div className="flex flex-wrap justify-between gap-2 text-sm text-ink-muted">
            <span>
              {formatMoney(event.ticket_price)} {quote.valid && `× ${quote.tickets}`}
            </span>
            <span>{quote.valid ? formatMoney(quote.total) : '—'}</span>
          </div>
          <p aria-live="polite" className="mt-2 flex flex-wrap justify-between gap-2 font-semibold">
            <span>Total</span>
            <span>{quote.valid ? formatMoney(quote.total) : '—'}</span>
          </p>
        </div>
        <p className="rounded-xl bg-primary-tint px-4 py-3 text-sm leading-5 text-ink-muted">
          Demo payment only. There is no real charge or collection of payment credentials.
        </p>
        {error && (
          <p className="text-sm text-error" role="alert">
            {error}
          </p>
        )}
        <Button
          className="w-full px-5 py-3.5"
          disabled={pending || blocked || !quote.valid}
          type="submit"
          variant="primary"
        >
          {pending ? 'Processing demo booking…' : 'Confirm demo booking'}
        </Button>
        {pending && (
          <p className="sr-only" role="status">
            Processing demo booking. Please wait.
          </p>
        )}
      </form>
    </Dialog>
  )
}
