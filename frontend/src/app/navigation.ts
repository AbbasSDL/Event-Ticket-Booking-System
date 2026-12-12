import { useSyncExternalStore, type MouseEvent } from 'react'
import type { AccountRole } from '../types/account'

export const USER_HOME = '/user/home'
export const USER_TICKETS = '/user/tickets'
export const USER_PROFILE = '/user/profile'
export const ADMIN_HOME = '/admin/home'
export const ADMIN_PROFILE = '/admin/profile'

const NAVIGATION_EVENT = 'eventide:navigation'

function subscribe(update: () => void) {
  window.addEventListener(NAVIGATION_EVENT, update)
  window.addEventListener('popstate', update)
  window.addEventListener('hashchange', update)
  return () => {
    window.removeEventListener(NAVIGATION_EVENT, update)
    window.removeEventListener('popstate', update)
    window.removeEventListener('hashchange', update)
  }
}

function locationSnapshot() {
  const { pathname, search, hash } = window.location
  return pathname + search + hash
}

export function useLocation() {
  return useSyncExternalStore(subscribe, locationSnapshot)
}

export function routePath(location: string) {
  return location.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/'
}

export function navigate(path: string, replace = false) {
  if (path === locationSnapshot()) return
  if (replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  window.dispatchEvent(new Event(NAVIGATION_EVENT))
}

export function followAppLink(event: MouseEvent<HTMLAnchorElement>) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey
  )
    return
  const { pathname, search, hash } = event.currentTarget
  const destination = pathname + search + hash
  if (destination === locationSnapshot()) return
  event.preventDefault()
  navigate(destination)
}

export function portalForPath(path: string): AccountRole {
  return /^\/admin(?:\/|$)/.test(path) ? 'admin' : 'user'
}

export function loginPath(role: AccountRole) {
  return role === 'admin' ? '/admin/login' : '/'
}

export function isUserPage(path: string) {
  return path === USER_HOME || path === USER_TICKETS || path === USER_PROFILE
}

export function userSection(path: string) {
  if (path === USER_TICKETS) return 'tickets'
  if (path === USER_PROFILE) return 'profile'
  return 'discover'
}
