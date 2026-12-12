import type { AccountRole } from '../types/account'
import type { LoginResponse } from '../features/auth/types'

export const AUTHENTICATION_EXPIRED_EVENT = 'eventide:authentication-expired'
export const SESSION_EXPIRED_MESSAGE = 'Your session expired or is invalid. Please sign in again.'

interface Session {
  role: AccountRole
  profileComplete: boolean
  expiresAt: number | null
}

const TOKEN_KEY = 'access_token'
const ROLE_KEY = 'account_role'
const PROFILE_KEY = 'profile_complete'
const EXPIRATION_KEY = 'eventide-session-expires-at'

// A sign-in can issue the same JWT twice within a second. Track session changes separately.
let sessionVersion = 0

export function getRequestCredentials() {
  return { token: sessionStorage.getItem(TOKEN_KEY), version: sessionVersion }
}

export function isCurrentSession(credentials: ReturnType<typeof getRequestCredentials>) {
  const current = getRequestCredentials()
  return current.token === credentials.token && current.version === credentials.version
}

export function readSession(): Session | null {
  if (!sessionStorage.getItem(TOKEN_KEY)) return null
  const role = sessionStorage.getItem(ROLE_KEY)
  if (role !== 'user' && role !== 'admin') return null

  const savedExpiration = Number(sessionStorage.getItem(EXPIRATION_KEY))
  return {
    role,
    profileComplete: sessionStorage.getItem(PROFILE_KEY) === 'true',
    expiresAt:
      Number.isSafeInteger(savedExpiration) && savedExpiration > 0 ? savedExpiration : null,
  }
}

export function saveSession(result: LoginResponse): Session {
  const session = {
    role: result.role,
    profileComplete: result.profile_complete,
    expiresAt: Date.now() + result.expires_in * 1000,
  }
  sessionVersion += 1
  sessionStorage.setItem(TOKEN_KEY, result.access_token)
  sessionStorage.setItem(ROLE_KEY, session.role)
  sessionStorage.setItem(PROFILE_KEY, String(session.profileComplete))
  sessionStorage.setItem(EXPIRATION_KEY, String(session.expiresAt))
  return session
}

export function completeProfile() {
  sessionStorage.setItem(PROFILE_KEY, 'true')
  return readSession()
}

export function clearSession() {
  sessionVersion += 1
  for (const key of [TOKEN_KEY, ROLE_KEY, PROFILE_KEY, EXPIRATION_KEY]) {
    sessionStorage.removeItem(key)
  }
}

export function expireSession() {
  clearSession()
  window.dispatchEvent(new Event(AUTHENTICATION_EXPIRED_EVENT))
}
