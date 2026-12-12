import type { ReactNode } from 'react'
import EventPassArtwork from '../../components/ui/EventPassArtwork'
import ThemeToggle, { type ThemeMode } from '../../components/ui/ThemeToggle'
import type { AccountRole } from '../../types/account'

interface AuthLayoutProps {
  role: AccountRole
  accent: string
  theme: ThemeMode
  onToggleTheme: () => void
  children: ReactNode
}

export default function AuthLayout({
  role,
  accent,
  theme,
  onToggleTheme,
  children,
}: AuthLayoutProps) {
  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-canvas px-5 py-10 pt-20 text-ink lg:pt-10">
      <div className="absolute right-5 top-5 z-10">
        <ThemeToggle onToggle={onToggleTheme} theme={theme} />
      </div>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -left-36 -top-32 h-96 w-96 rounded-full blur-3xl ${
          role === 'admin' ? 'bg-tier-vip/10' : 'bg-primary-tint'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-32 top-[20%] h-[28rem] w-[28rem] rounded-full blur-3xl ${
          role === 'admin' ? 'bg-tier-vip/20' : 'bg-tier-family/35'
        }`}
      />
      <div className="relative mx-auto grid w-full max-w-7xl items-stretch gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden min-h-[620px] flex-col justify-between overflow-hidden rounded-[2rem] border border-border/70 bg-gradient-to-br from-surface via-surface to-neutral-100 p-8 dark:to-neutral-900 lg:flex xl:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 top-20 h-80 w-80 rounded-full bg-primary/10 blur-3xl"
          />
          <div className="relative z-10 flex items-center justify-between">
            <a className={`text-sm font-bold uppercase tracking-[0.3em] ${accent}`} href="/">
              Eventide
            </a>
            <span className="rounded-full border border-border bg-surface/70 px-3 py-1.5 text-xs font-medium text-ink-muted">
              {role === 'admin' ? 'Organizer portal' : 'Your event pass'}
            </span>
          </div>
          <div className="relative flex flex-1 items-center justify-center">
            <EventPassArtwork accentColor={role === 'admin' ? '#b8863b' : '#9daab2'} />
          </div>
          <div className="relative z-10 max-w-xl">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-ink-muted">
              {role === 'admin' ? 'Organizer access' : 'Live for the moment'}
            </p>
            <p className="mt-4 text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
              {role === 'admin' ? 'Your events, all in one place.' : 'Discover tomorrow.'}
            </p>
            <p className="mt-4 max-w-lg leading-7 text-ink-muted">
              {role === 'admin'
                ? 'Sign in to manage event details and keep ticket inventory in sync.'
                : 'Sign in to discover events and keep every ticket close at hand.'}
            </p>
          </div>
        </section>
        <section className="glass-card mx-auto flex w-full max-w-lg flex-col justify-center rounded-[2rem] p-7 sm:p-10">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <a className={`text-sm font-bold uppercase tracking-[0.3em] ${accent}`} href="/">
              Eventide
            </a>
            <span className="text-xs uppercase tracking-wider text-ink-muted">
              {role === 'admin' ? 'Organizer' : 'User'}
            </span>
          </div>
          {children}
        </section>
      </div>
    </main>
  )
}
