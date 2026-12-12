import { InputField, PasswordInput } from '../../components/ui/Fields'
import type { AuthCredentials } from './types'

interface AuthCredentialsFieldsProps {
  values: AuthCredentials
  onChange: (field: keyof AuthCredentials, value: string) => void
  registering?: boolean
}

export default function AuthCredentialsFields({
  values,
  onChange,
  registering,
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
        autoComplete={registering ? 'new-password' : 'current-password'}
        className="backdrop-blur-md"
        id="password"
        label="Password"
        maxLength={128}
        minLength={8}
        name="password"
        onChange={(event) => onChange('password', event.target.value)}
        placeholder="Enter your password"
        required
        value={values.password}
      />
    </>
  )
}
