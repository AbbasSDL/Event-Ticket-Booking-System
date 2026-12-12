import { useState } from 'react'
import { useSubmission } from '../../hooks/useSubmission'
import { ApiError, errorMessage } from '../../services/apiError'
import type { EventItem } from '../events/types'
import { bookEvent } from './api'
import { checkoutQuote } from './checkoutQuote'
import type { BookingItem, DemoPaymentMethod } from './types'

interface Checkout {
  event: EventItem
  quantity: string
  paymentMethod: DemoPaymentMethod
  error: string
  blocked: boolean
}

interface CheckoutOptions {
  onBooked: (booking: BookingItem) => void
  refreshEvents: () => Promise<EventItem[] | undefined>
}

export function useCheckout({ onBooked, refreshEvents }: CheckoutOptions) {
  const [checkout, setCheckout] = useState<Checkout | null>(null)
  const { isPending, submit } = useSubmission()

  function open(event: EventItem) {
    if (isPending) return
    setCheckout({ event, quantity: '1', paymentMethod: 'demo_card', error: '', blocked: false })
  }

  function update(fields: Partial<Pick<Checkout, 'quantity' | 'paymentMethod'>>) {
    setCheckout(
      (current) =>
        current && { ...current, ...fields, error: current.blocked ? current.error : '' },
    )
  }

  function confirm() {
    if (!checkout || checkout.blocked) return
    const { event, paymentMethod, quantity } = checkout
    const quote = checkoutQuote(quantity, event.ticket_price, event.seats_available)
    if (!quote.valid) return

    void submit(async () => {
      try {
        const booking = await bookEvent(event.id, quote.tickets, paymentMethod, event.ticket_price)
        setCheckout(null)
        onBooked(booking)
        await refreshEvents()
      } catch (error) {
        if (error instanceof ApiError && (error.status === 409 || error.status === 404)) {
          const events = await refreshEvents()
          const current = events?.find((item) => item.id === event.id)
          setCheckout({
            ...checkout,
            event: current ?? { ...event, seats_available: 0 },
            blocked: !current,
            error: current
              ? `${error.message} Review the updated ticket details before confirming.`
              : events
                ? 'This event is no longer available. Close checkout to see other events.'
                : 'Availability could not be refreshed. Close checkout and reload events before trying again.',
          })
        } else {
          const uncertain =
            error instanceof ApiError && (error.kind !== 'http' || (error.status ?? 0) >= 500)
          setCheckout({
            ...checkout,
            blocked: uncertain,
            error: uncertain
              ? 'We could not confirm the outcome. Close checkout and check My Tickets before trying again.'
              : errorMessage(error),
          })
        }
      }
    })
  }

  return {
    checkout,
    isPending,
    open,
    confirm,
    update,
    close: () => {
      if (!isPending) setCheckout(null)
    },
  }
}
