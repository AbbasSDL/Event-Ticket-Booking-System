import { useEffect, useRef, useState } from 'react'
import { useSubmission } from '../../hooks/useSubmission'
import { errorMessage } from '../../services/apiError'
import type { AccountRole } from '../../types/account'
import { login, register } from './api'
import type { AuthCredentials, LoginResponse, RegisterInput } from './types'

export function useAuthActions(
  role: AccountRole,
  initialMessage: string,
  onAuthenticated: (result: LoginResponse) => void,
) {
  const [error, setError] = useState(initialMessage)
  const [notice, setNotice] = useState('')
  const controller = useRef<AbortController | null>(null)
  const { isPending, submit } = useSubmission()

  useEffect(() => () => controller.current?.abort(), [role])

  function run(action: (signal: AbortSignal) => Promise<void>) {
    return submit(async () => {
      const request = new AbortController()
      controller.current = request
      clearFeedback()
      try {
        await action(request.signal)
      } catch (error) {
        if (!request.signal.aborted) setError(errorMessage(error))
      } finally {
        controller.current = null
      }
    })
  }

  function clearFeedback() {
    setError('')
    setNotice('')
  }

  function signIn(credentials: AuthCredentials) {
    return run(async (signal) => {
      const result = await login(credentials, signal)
      if (result.role !== role) {
        setError(
          role === 'admin'
            ? 'This account does not have admin access.'
            : 'This account is registered for the admin portal.',
        )
        return
      }
      onAuthenticated(result)
    })
  }

  function registerAccount(input: RegisterInput, onRegistered: (email: string) => void) {
    return run(async (signal) => {
      const result = await register(input, signal)
      onRegistered(result.email)
      setNotice('Account created. You can now sign in.')
    })
  }

  return { error, notice, isPending, signIn, registerAccount, clearFeedback, setError, setNotice }
}
