import { useLayoutEffect, useState } from 'react'
import type { LoginResponse } from '../features/auth/types'
import {
  AUTHENTICATION_EXPIRED_EVENT,
  clearSession,
  completeProfile,
  expireSession,
  readSession,
  saveSession,
  SESSION_EXPIRED_MESSAGE,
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
  const [session, setSession] = useState(readSession)
  const [message, setMessage] = useState('')

  useLayoutEffect(() => {
    function handleExpired() {
      setSession(null)
      setMessage(SESSION_EXPIRED_MESSAGE)
      navigate(loginPath(portalForPath(window.location.pathname)), true)
    }
    window.addEventListener(AUTHENTICATION_EXPIRED_EVENT, handleExpired)
    return () => window.removeEventListener(AUTHENTICATION_EXPIRED_EVENT, handleExpired)
  }, [])

  useLayoutEffect(() => {
    const expiresAt = session?.expiresAt
    if (!expiresAt) return
    let timer: number | undefined

    function checkExpiration() {
      window.clearTimeout(timer)
      if (!expiresAt) return
      const remaining = expiresAt - Date.now()
      if (remaining <= 0) expireSession()
      else timer = window.setTimeout(checkExpiration, Math.min(remaining, 2_147_483_647))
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
    setMessage('')
    setSession(next)

    const path = routePath(window.location.pathname)
    if (next.role === 'admin') navigate(next.profileComplete ? ADMIN_HOME : ADMIN_PROFILE, true)
    else if (!isUserPage(path)) navigate(USER_HOME, true)
  }

  function finishAdminProfile() {
    setSession(completeProfile())
    navigate(ADMIN_HOME, true)
  }

  function signOut() {
    clearSession()
    setMessage('')
    setSession(null)
    navigate('/', true)
  }

  return { session, message, signIn, signOut, finishAdminProfile }
}
