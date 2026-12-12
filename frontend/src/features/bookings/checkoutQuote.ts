type Quote = { valid: true; tickets: number; total: number } | { valid: false; error: string }

const MAX_BOOKING_TOTAL_CENTS = 999_999_999_999

export function checkoutQuote(
  quantity: string,
  unitPrice: string | number,
  seatsAvailable: number,
): Quote {
  if (seatsAvailable < 1)
    return { valid: false, error: 'Tickets are no longer available for this event.' }

  const tickets = Number(quantity)
  if (
    !/^\d+$/.test(quantity) ||
    !Number.isSafeInteger(tickets) ||
    tickets < 1 ||
    tickets > seatsAvailable
  ) {
    return { valid: false, error: `Choose a whole number from 1 to ${seatsAvailable}.` }
  }

  const cents = Math.round(Number(unitPrice) * 100)
  if (!Number.isSafeInteger(cents) || cents < 0) {
    return { valid: false, error: 'The ticket price is unavailable.' }
  }
  const totalCents = cents * tickets
  if (totalCents > MAX_BOOKING_TOTAL_CENTS) {
    return { valid: false, error: 'Choose fewer tickets for this booking.' }
  }
  return { valid: true, tickets, total: totalCents / 100 }
}
