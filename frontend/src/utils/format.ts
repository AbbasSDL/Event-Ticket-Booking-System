const configuredCurrency: unknown = import.meta.env.VITE_TICKET_CURRENCY
export const ticketCurrency =
  typeof configuredCurrency === 'string' &&
  Intl.supportedValuesOf('currency').includes(configuredCurrency.toUpperCase())
    ? configuredCurrency.toUpperCase()
    : 'INR'

const moneyFormat = new Intl.NumberFormat(ticketCurrency === 'INR' ? 'en-IN' : 'en-US', {
  style: 'currency',
  currency: ticketCurrency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const dateTimeFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function formatMoney(value: string | number): string {
  const amount = typeof value === 'string' && !value.trim() ? NaN : Number(value)
  return Number.isFinite(amount) ? moneyFormat.format(amount) : '—'
}

export function formatDateTime(value: string): string {
  const time = Date.parse(value)
  return Number.isFinite(time) ? dateTimeFormat.format(time) : 'Date unavailable'
}

export function toLocalDateTime(value: string): string {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}
