import { useState, type ReactNode } from 'react'
import Button from '../../components/ui/Button'
import type { AccountRole } from '../../types/account'
import AuthCredentialsFields from './AuthCredentialsFields'
import type { AuthCredentials } from './types'

interface LoginFormProps {
  initialEmail: string
  pending: boolean
  role: AccountRole
  feedback: ReactNode
  onSubmit: (credentials: AuthCredentials) => void
}

export default function LoginForm({
  initialEmail,
  pending,
  role,
  feedback,
  onSubmit,
}: LoginFormProps) {
  const [credentials, setCredentials] = useState<AuthCredentials>({
    email: initialEmail,
    password: '',
  })

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!pending) onSubmit(credentials)
      }}
    >
      <fieldset className="min-w-0 space-y-5" disabled={pending}>
        <AuthCredentialsFields
          onChange={(field, value) => setCredentials((current) => ({ ...current, [field]: value }))}
          values={credentials}
        />
      </fieldset>
      {feedback}
      <Button
        className="w-full px-5 py-3.5"
        disabled={pending}
        type="submit"
        variant={role === 'admin' ? 'vip' : 'primary'}
      >
        {pending ? 'Signing in…' : role === 'admin' ? 'Admin sign in' : 'User sign in'}
      </Button>
    </form>
  )
}
