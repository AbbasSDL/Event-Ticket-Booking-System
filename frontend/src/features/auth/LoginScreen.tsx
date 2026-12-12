import { useState } from 'react'
import FeedbackToast from '../../components/ui/FeedbackToast'
import type { ThemeMode } from '../../components/ui/ThemeToggle'
import type { AccountRole } from '../../types/account'
import AuthLayout from './AuthLayout'
import LoginForm from './LoginForm'
import PortalTabs from './PortalTabs'
import RegistrationForm from './RegistrationForm'
import type { LoginResponse } from './types'
import { useAuthActions } from './useAuthActions'

interface LoginScreenProps {
  role: AccountRole
  theme: ThemeMode
  initialMessage: string
  onToggleTheme: () => void
  onSelectPortal: (role: AccountRole) => void
  onAuthenticated: (result: LoginResponse) => void
}

export default function LoginScreen({
  role,
  theme,
  initialMessage,
  onToggleTheme,
  onSelectPortal,
  onAuthenticated,
}: LoginScreenProps) {
  const [registration, setRegistration] = useState(false)
  const [email, setEmail] = useState('')
  const auth = useAuthActions(role, initialMessage, onAuthenticated)
  const registering = registration && role === 'user'
  const admin = role === 'admin'
  const accent = admin ? 'text-tier-vip' : 'text-primary'
  const heading = registering ? 'Create your account' : admin ? 'Admin sign in' : 'User sign in'
  const description = registering
    ? 'Create a user account to discover events and book tickets.'
    : admin
      ? 'Keep every event and seat count running smoothly.'
      : 'Your next great night out is just around the corner.'

  function selectPortal(next: AccountRole) {
    if (next === role) return
    setRegistration(false)
    auth.clearFeedback()
    onSelectPortal(next)
  }

  const feedback = (
    <>
      {auth.error && (
        <FeedbackToast message={auth.error} onDismiss={() => auth.setError('')} type="error" />
      )}
      {auth.notice && (
        <FeedbackToast message={auth.notice} onDismiss={() => auth.setNotice('')} type="success" />
      )}
    </>
  )

  return (
    <AuthLayout accent={accent} onToggleTheme={onToggleTheme} role={role} theme={theme}>
      <PortalTabs disabled={auth.isPending} onSelect={selectPortal} role={role} />
      <div aria-labelledby={`${role}-portal-tab`} id="portal-panel" role="tabpanel">
        <div className="mb-8">
          <p className={`mb-3 text-sm font-semibold uppercase tracking-widest ${accent}`}>
            {registering ? 'Get started' : admin ? 'Organizer access' : 'Welcome back'}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">{heading}</h1>
          <p className="mt-3 text-sm leading-6 text-ink-muted">{description}</p>
        </div>
        {registering ? (
          <RegistrationForm
            feedback={feedback}
            initialEmail={email}
            onInvalid={() => auth.setError('Check the highlighted registration fields.')}
            onSubmit={(input) =>
              void auth.registerAccount(input, (registeredEmail) => {
                setEmail(registeredEmail)
                setRegistration(false)
              })
            }
            pending={auth.isPending}
          />
        ) : (
          <LoginForm
            feedback={feedback}
            initialEmail={email}
            key={role}
            onSubmit={(input) => void auth.signIn(input)}
            pending={auth.isPending}
            role={role}
          />
        )}
        <div className="mt-8 border-t border-border/60 pt-6 text-center">
          {admin ? (
            <p className="text-xs leading-5 text-ink-muted">
              Admin accounts are created by an existing administrator.
            </p>
          ) : (
            <>
              <p className="mb-2 text-xs text-ink-muted">
                {registering ? 'Already have an account?' : 'New here?'}
              </p>
              <button
                className={`mb-5 min-h-8 text-sm font-semibold underline underline-offset-4 transition hover:text-primary-hover ${accent}`}
                disabled={auth.isPending}
                onClick={() => {
                  setRegistration(!registering)
                  auth.clearFeedback()
                }}
                type="button"
              >
                {registering ? 'Back to sign in' : 'Create account'}
              </button>
            </>
          )}
        </div>
      </div>
    </AuthLayout>
  )
}
