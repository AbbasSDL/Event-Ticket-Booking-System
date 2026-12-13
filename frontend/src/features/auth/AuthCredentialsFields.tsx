import { InputField, PasswordInput } from '../../components/ui/Fields'
import { PASSWORD_LENGTH_MESSAGE } from './passwordPolicy'
import type { AuthCredentials } from './types'

interface AuthCredentialsFieldsProps {
  values: AuthCredentials
  onChange: (field: keyof AuthCredentials, value: string) => void
  registering?: boolean
  passwordError?: string
}

export default function AuthCredentialsFields({
  values,
  onChange,
  registering,
  passwordError,
}: AuthCredentialsFieldsProps) {
  return (
    <>
      <InputField
        autoComplete="email"
        className="backdrop-blur-md"
        id="email"
        label="Email address"
        name="email"
        onChange={(event) => onChange('email', event.target.value)}
        placeholder="you@example.com"
        required
        type="email"
        value={values.email}
      />
      <PasswordInput
        aria-describedby={registering && !passwordError ? 'password-hint' : undefined}
        autoComplete={registering ? 'new-password' : 'current-password'}
        className="backdrop-blur-md"
        error={passwordError}
        id="password"
        label="Password"
        minLength={registering ? undefined : 8}
        name="password"
        onChange={(event) => onChange('password', event.target.value)}
        placeholder="Enter your password"
        required
        value={values.password}
      />
      {registering && !passwordError && (
        <p className="-mt-3 text-xs leading-5 text-ink-muted" id="password-hint">
          {PASSWORD_LENGTH_MESSAGE} A passphrase of several unrelated words works well.
        </p>
      )}
    </>
  )
}
