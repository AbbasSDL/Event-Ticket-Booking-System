import { useLayoutEffect, useRef, type ReactNode } from 'react'
import {
  ADMIN_HOME,
  followAppLink,
  routePath,
  USER_HOME,
  USER_PROFILE,
  USER_TICKETS,
  useLocation,
  userSection,
} from '../../app/navigation'
import type { AccountRole } from '../../types/account'
import Button from '../ui/Button'
import ThemeToggle, { type ThemeMode } from '../ui/ThemeToggle'

interface WorkspaceLayoutProps {
  role: AccountRole
  theme: ThemeMode
  onToggleTheme: () => void
  onLogout: () => void
  children: ReactNode
}

function navClass(active: boolean) {
  return `whitespace-nowrap rounded-full border border-transparent px-4 py-2 text-sm transition hover:bg-surface ${
    active
      ? 'bg-primary-tint font-semibold text-primary shadow-sm'
      : 'text-ink-muted hover:text-ink'
  }`
}

export default function WorkspaceLayout({
  role,
  theme,
  onToggleTheme,
  onLogout,
  children,
}: WorkspaceLayoutProps) {
  const location = useLocation()
  const priorLocation = useRef(location)
  const section = userSection(routePath(location))
  const admin = role === 'admin'

  useLayoutEffect(() => {
    if (location.endsWith('#upcoming-events')) {
      const upcoming = document.getElementById('upcoming-events')
      upcoming?.focus({ preventScroll: true })
      upcoming?.scrollIntoView?.()
    } else if (priorLocation.current !== location) {
      document.getElementById('workspace-main')?.focus()
      document.getElementById('workspace-main')?.scrollIntoView?.()
    }
    priorLocation.current = location
  }, [location])

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        className="sr-only z-30 rounded-lg bg-surface px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        href="#workspace-main"
      >
        Skip to main content
      </a>
      <header className="glass-bar sticky top-0 z-20 border-b px-4 sm:px-6">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3 lg:gap-x-8">
          <a
            className="flex items-center gap-2 text-sm font-bold tracking-[0.18em] text-ink"
            href={admin ? ADMIN_HOME : USER_HOME}
            onClick={followAppLink}
          >
            <span
              aria-hidden="true"
              className="grid size-8 place-items-center rounded-xl bg-primary text-xs font-black text-on-primary"
            >
              E
            </span>{' '}
            EVENTIDE
          </a>
          {!admin && (
            <nav
              aria-label="Primary navigation"
              className="order-3 flex w-full flex-wrap items-center gap-1 lg:order-none lg:w-auto"
            >
              <a
                aria-current={section === 'discover' ? 'page' : undefined}
                className={navClass(section === 'discover')}
                href={USER_HOME}
                onClick={followAppLink}
              >
                Discover
              </a>
              <a
                className="whitespace-nowrap rounded-full px-3 py-2 text-sm text-ink-muted transition hover:bg-surface hover:text-ink"
                href={`${USER_HOME}#upcoming-events`}
                onClick={followAppLink}
              >
                Events
              </a>
              <a
                aria-current={section === 'tickets' ? 'page' : undefined}
                className={navClass(section === 'tickets')}
                href={USER_TICKETS}
                onClick={followAppLink}
              >
                My Tickets
              </a>
            </nav>
          )}
          <div className="flex items-center gap-3">
            <ThemeToggle onToggle={onToggleTheme} theme={theme} />
            {admin ? (
              <Button className="px-4 py-2 text-sm" onClick={onLogout}>
                Sign out
              </Button>
            ) : (
              <a
                aria-current={section === 'profile' ? 'page' : undefined}
                className={`inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-primary hover:text-primary ${section === 'profile' ? 'text-primary' : ''}`}
                href={USER_PROFILE}
                onClick={followAppLink}
              >
                <span
                  aria-hidden="true"
                  className="grid size-7 place-items-center rounded-full bg-primary-tint font-semibold text-primary"
                >
                  U
                </span>
                User Account
              </a>
            )}
          </div>
        </div>
      </header>
      <main
        className="mx-auto min-w-0 max-w-[1480px] px-4 py-7 sm:px-6 sm:py-10"
        id="workspace-main"
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  )
}
