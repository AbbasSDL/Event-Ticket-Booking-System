import type { AccountRole } from '../types/account'
import type { LoginResponse } from '../features/auth/types'
import { isPositiveInteger, isRecord } from './validation'

export const AUTHENTICATION_EXPIRED_EVENT = 'eventide:authentication-expired'
export const SESSION_EXPIRED_MESSAGE = 'Your session expired or is invalid. Please sign in again.'

const SESSION_STORAGE_KEY = 'eventide-session'
const SESSION_CHANGED_EVENT = 'eventide:session-changed'
const EXPIRED_SESSION = 'expired'
export const EXPIRED_SESSION_SNAPSHOT = JSON.stringify(EXPIRED_SESSION)

interface Session {
  id: string
  token: string
  role: AccountRole
  profileComplete: boolean
  expiresAt: number | null
}

const TOKEN_KEY = 'access_token'
const ROLE_KEY = 'account_role'
const PROFILE_KEY = 'profile_complete'
const EXPIRATION_KEY = 'eventide-session-expires-at'

function createSessionId() {
  // A sign-in can issue the same JWT twice within a second, including in different tabs.
  return crypto.getRandomValues(new Uint32Array(4)).join('-')
}

export function subscribeToSession(update: () => void) {
  function handleStorage(event: StorageEvent) {
    if (
      event.storageArea === localStorage &&
      (event.key === SESSION_STORAGE_KEY || event.key === null)
    ) {
      update()
    }
  }

  window.addEventListener('storage', handleStorage)
  window.addEventListener(SESSION_CHANGED_EVENT, update)
  return () => {
    window.removeEventListener('storage', handleStorage)
    window.removeEventListener(SESSION_CHANGED_EVENT, update)
  }
}

export function getSessionSnapshot() {
  return localStorage.getItem(SESSION_STORAGE_KEY)
}

function writeSession(session: Session | null | typeof EXPIRED_SESSION) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
  window.dispatchEvent(new Event(SESSION_CHANGED_EVENT))
}

export function getRequestCredentials() {
  const session = readSession()
  return { token: session?.token ?? null, version: session?.id }
}

export function isCurrentSession(credentials: ReturnType<typeof getRequestCredentials>) {
  const current = getRequestCredentials()
  return current.token === credentials.token && current.version === credentials.version
}

export function readSession(saved = getSessionSnapshot()): Session | null {
  if (saved === null) return null

  try {
    const session: unknown = JSON.parse(saved)
    if (!isRecord(session)) return null
    const { id, token, role, profileComplete, expiresAt } = session
    if (
      typeof id !== 'string' ||
      typeof token !== 'string' ||
      !token ||
      (role !== 'user' && role !== 'admin') ||
      typeof profileComplete !== 'boolean' ||
      (expiresAt !== null && !isPositiveInteger(expiresAt))
    ) {
      return null
    }

    return { id, token, role, profileComplete, expiresAt }
  } catch {
    return null
  }
}

export function migrateLegacySession() {
  const token = sessionStorage.getItem(TOKEN_KEY)
  const role = sessionStorage.getItem(ROLE_KEY)
  if (getSessionSnapshot() === null && token && (role === 'user' || role === 'admin')) {
    const expiresAt = Number(sessionStorage.getItem(EXPIRATION_KEY))
    writeSession({
      id: createSessionId(),
      token,
      role,
      profileComplete: sessionStorage.getItem(PROFILE_KEY) === 'true',
      expiresAt: isPositiveInteger(expiresAt) ? expiresAt : null,
    })
  }
  for (const key of [TOKEN_KEY, ROLE_KEY, PROFILE_KEY, EXPIRATION_KEY]) {
    sessionStorage.removeItem(key)
  }
}

export function saveSession(result: LoginResponse): Session {
  const session = {
    id: createSessionId(),
    token: result.access_token,
    role: result.role,
    profileComplete: result.profile_complete,
    expiresAt: Date.now() + result.expires_in * 1000,
  }
  writeSession(session)
  return session
}

export function completeProfile(sessionId: string) {
  const session = readSession()
  if (session?.id !== sessionId) return null
  const next = { ...session, profileComplete: true }
  writeSession(next)
  return next
}

export function clearSession() {
  // The sign-out record takes precedence over sessions saved by older tabs.
  writeSession(null)
}

export function expireSession() {
  writeSession(EXPIRED_SESSION)
  window.dispatchEvent(new Event(AUTHENTICATION_EXPIRED_EVENT))
}
