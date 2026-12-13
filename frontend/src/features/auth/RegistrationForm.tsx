import { useState, type FormEvent, type ReactNode } from 'react'
import Button from '../../components/ui/Button'
import ProfileFields from '../profile/ProfileFields'
import {
  EMPTY_PROFILE,
  toProfileInput,
  validateProfile,
  type ProfileErrors,
} from '../profile/profileForm'
import AuthCredentialsFields from './AuthCredentialsFields'
import { newPasswordError } from './passwordPolicy'
import type { AuthCredentials, RegisterInput } from './types'

interface RegistrationFormProps {
  initialEmail: string
  pending: boolean
  feedback: ReactNode
  onInvalid: () => void
  onSubmit: (input: RegisterInput) => void
}

export default function RegistrationForm({
  initialEmail,
  pending,
  feedback,
  onInvalid,
  onSubmit,
}: RegistrationFormProps) {
  const [credentials, setCredentials] = useState<AuthCredentials>({
    email: initialEmail,
    password: '',
  })
  const [profile, setProfile] = useState(EMPTY_PROFILE)
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [passwordError, setPasswordError] = useState('')

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const validation = validateProfile(profile, true)
    const passwordValidation = newPasswordError(credentials.password)
    const profileInput = toProfileInput(profile)
    setErrors(validation)
    setPasswordError(passwordValidation)
    if (Object.keys(validation).length || passwordValidation || !profileInput.phone_number) {
      onInvalid()
      return
    }
    onSubmit({ ...credentials, ...profileInput, phone_number: profileInput.phone_number })
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit}>
      <fieldset className="min-w-0 space-y-5" disabled={pending}>
        <ProfileFields
          className="backdrop-blur-md"
          errors={errors}
          onChange={(field, value) => {
            setProfile((current) => ({ ...current, [field]: value }))
            setErrors((current) => ({ ...current, [field]: undefined }))
          }}
          phoneRequired
          prefix="registration"
          values={profile}
        />
        <AuthCredentialsFields
          onChange={(field, value) => {
            setCredentials((current) => ({ ...current, [field]: value }))
            if (field === 'password') setPasswordError('')
          }}
          passwordError={passwordError}
          registering
          values={credentials}
        />
      </fieldset>
      {feedback}
      <Button className="w-full px-5 py-3.5" disabled={pending} type="submit" variant="primary">
        {pending ? 'Creating account…' : 'Create your account'}
      </Button>
    </form>
  )
}
