import { useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import type { LoginResponse } from '../features/auth/types'
import {
  AUTHENTICATION_EXPIRED_EVENT,
  clearSession,
  completeProfile,
  expireSession,
  EXPIRED_SESSION_SNAPSHOT,
  getSessionSnapshot,
  migrateLegacySession,
  readSession,
  saveSession,
  SESSION_EXPIRED_MESSAGE,
  subscribeToSession,
} from '../services/session'
import {
  ADMIN_HOME,
  ADMIN_PROFILE,
  isUserPage,
  loginPath,
  navigate,
  portalForPath,
  routePath,
  USER_HOME,
} from './navigation'

export function useApplicationSession() {
  const snapshot = useSyncExternalStore(subscribeToSession, getSessionSnapshot)
  const session = useMemo(() => readSession(snapshot), [snapshot])
  const message = snapshot === EXPIRED_SESSION_SNAPSHOT ? SESSION_EXPIRED_MESSAGE : ''

  useLayoutEffect(() => {
    function handleExpired() {
      navigate(loginPath(portalForPath(window.location.pathname)), true)
    }

    window.addEventListener(AUTHENTICATION_EXPIRED_EVENT, handleExpired)
    migrateLegacySession()
    return () => window.removeEventListener(AUTHENTICATION_EXPIRED_EVENT, handleExpired)
  }, [])

  useLayoutEffect(() => {
    if (!session?.expiresAt) return
    const { id, expiresAt } = session
    let timer: number | undefined

    const checkExpiration = () => {
      window.clearTimeout(timer)
      const remaining = expiresAt - Date.now()
      if (remaining > 0)
        timer = window.setTimeout(checkExpiration, Math.min(remaining, 2_147_483_647))
      else if (readSession()?.id === id) expireSession()
    }

    checkExpiration()
    document.addEventListener('visibilitychange', checkExpiration)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', checkExpiration)
    }
  }, [session])

  function signIn(result: LoginResponse) {
    const next = saveSession(result)

    const path = routePath(window.location.pathname)
    if (next.role === 'admin') navigate(next.profileComplete ? ADMIN_HOME : ADMIN_PROFILE, true)
    else if (!isUserPage(path)) navigate(USER_HOME, true)
  }

  function finishAdminProfile() {
    if (session && completeProfile(session.id)) navigate(ADMIN_HOME, true)
  }

  function signOut() {
    clearSession()
    navigate('/', true)
  }

  return { session, message, signIn, signOut, finishAdminProfile }
}
