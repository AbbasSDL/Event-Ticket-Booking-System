import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMPTY_EVENT, validateEvent } from '../features/admin/eventForm'
import { checkoutQuote } from '../features/bookings/checkoutQuote'
import { EMPTY_PROFILE, toProfileInput, validateProfile } from '../features/profile/profileForm'
import {
  clearSession,
  completeProfile,
  migrateLegacySession,
  readSession,
  saveSession,
} from '../services/session'
import { formatDateTime, formatMoney, toLocalDateTime } from '../utils/format'

afterEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('checkout and display', () => {
  it.each(['', '-1', '1.2', '0', '3', '99'])(
    'rejects an invalid quantity %j without a total',
    (quantity) => {
      expect(checkoutQuote(quantity, '1.99', 2)).toEqual({
        valid: false,
        error: 'Choose a whole number from 1 to 2.',
      })
    },
  )

  it('calculates a decimal total and handles a free ticket', () => {
    expect(checkoutQuote('3', '0.10', 3)).toEqual({ valid: true, tickets: 3, total: 0.3 })
    expect(checkoutQuote('1', '0.00', 8)).toEqual({ valid: true, tickets: 1, total: 0 })
    expect(checkoutQuote('200', '99999999.99', 250).valid).toBe(false)
  })

  it('formats stored prices without converting them and safely displays invalid dates', () => {
    expect(formatMoney('123456.50')).toBe('₹1,23,456.50')
    expect(formatMoney('')).toBe('—')
    expect(formatDateTime('invalid')).toBe('Date unavailable')
    expect(toLocalDateTime('invalid')).toBe('')
    expect(toLocalDateTime('2030-08-15T12:40:00Z')).toMatch(/^2030-08-15T\d{2}:\d{2}$/)
  })

  it('formats rupees even with a legacy USD build setting', async () => {
    vi.stubEnv('VITE_TICKET_CURRENCY', 'USD')
    vi.resetModules()
    const format = await import('../utils/format')
    expect(format.formatMoney('123456.50')).toBe('₹1,23,456.50')
  })
})

describe('form validation', () => {
  it('requires a phone number only for user profiles and trims optional values', () => {
    const draft = { ...EMPTY_PROFILE, fullName: '  Example Name  ', gender: '  ' }
    expect(validateProfile(draft, false)).toEqual({})
    expect(validateProfile(draft, true)).toEqual({ phone: 'Enter your phone number.' })
    expect(toProfileInput(draft)).toEqual({
      full_name: 'Example Name',
      phone_number: null,
      gender: null,
      address: null,
    })
  })

  it('normalizes Indian mobile numbers and validates optional numbers when entered', () => {
    const draft = { ...EMPTY_PROFILE, fullName: 'Example Name', phone: '+91 98765-43210' }
    expect(validateProfile(draft, true)).toEqual({})
    expect(toProfileInput(draft).phone_number).toBe('+919876543210')
    expect(validateProfile({ ...draft, phone: '5123456789' }, false).phone).toContain('10-digit')
    expect(validateProfile({ ...draft, phone: '+91+919876543210' }, true).phone).toContain(
      '10-digit',
    )
  })

  it('rejects blank text, impossible stock, and missing dates together', () => {
    expect(validateEvent({ ...EMPTY_EVENT, name: ' ', seats_available: '2.2' })).toMatchObject({
      valid: false,
      errors: {
        name: expect.any(String),
        starts_at: expect.any(String),
        seats_available: expect.any(String),
      },
    })
  })

  it('requires positive seats for a new event and supports editing a sold-out event', () => {
    const draft = {
      event_code: 'TEST-01',
      name: 'Demo Event',
      venue: 'Demo Hall',
      category: 'Music',
      starts_at: '2030-08-15T18:00',
      ticket_price: '25.00',
      seats_available: '0',
    }
    expect(validateEvent(draft)).toMatchObject({
      valid: false,
      errors: { seats_available: expect.any(String) },
    })
    expect(validateEvent(draft, true)).toMatchObject({ valid: true, input: { seats_available: 0 } })
  })
})

it('uses the API lifetime for sign-in and preserves a pre-refactor session', () => {
  sessionStorage.setItem('access_token', 'legacy-demo-session')
  sessionStorage.setItem('account_role', 'admin')
  migrateLegacySession()
  expect(readSession()).toMatchObject({
    expiresAt: null,
    profileComplete: false,
    role: 'admin',
    token: 'legacy-demo-session',
  })
  expect(sessionStorage.getItem('access_token')).toBeNull()

  vi.useFakeTimers()
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'))
  const session = saveSession({
    access_token: 'new-demo-session',
    token_type: 'bearer',
    expires_in: 60,
    role: 'admin',
    profile_complete: false,
  })
  expect(session).toMatchObject({
    expiresAt: Date.parse('2030-01-01T00:01:00Z'),
    profileComplete: false,
    role: 'admin',
  })
  expect(completeProfile(session.id)?.profileComplete).toBe(true)
})

it('keeps an older tab signed out when it upgrades after logout', () => {
  sessionStorage.setItem('access_token', 'legacy-demo-session')
  sessionStorage.setItem('account_role', 'user')
  clearSession()
  migrateLegacySession()
  expect(readSession()).toBeNull()
})
