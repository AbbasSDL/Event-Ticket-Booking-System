import { useState, type FormEvent } from 'react'
import Button from '../../components/ui/Button'
import FeedbackToast from '../../components/ui/FeedbackToast'
import { InputField } from '../../components/ui/Fields'
import { useSubmission } from '../../hooks/useSubmission'
import { errorMessage } from '../../services/apiError'
import { updateProfile } from './api'
import ProfileFields from './ProfileFields'
import {
  EMPTY_PROFILE,
  toProfileDraft,
  toProfileInput,
  validateProfile,
  type ProfileDraft,
  type ProfileErrors,
} from './profileForm'
import type { UserProfileResponse } from './types'

type ProfileFormProps = {
  onSaved: (profile: UserProfileResponse) => void
} & (
  | { profile?: undefined; onCancel?: undefined }
  | { profile: UserProfileResponse; onCancel: () => void }
)

export default function ProfileForm({ profile, onCancel, onSaved }: ProfileFormProps) {
  const [draft, setDraft] = useState(() => (profile ? toProfileDraft(profile) : EMPTY_PROFILE))
  const [errors, setErrors] = useState<ProfileErrors>({})
  const [feedback, setFeedback] = useState('')
  const { isPending, submit } = useSubmission()
  const editing = profile !== undefined

  function updateField(field: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback('')
    const validation = validateProfile(draft, editing)
    setErrors(validation)
    if (Object.keys(validation).length) {
      setFeedback('Check the highlighted profile fields.')
      return
    }

    void submit(async () => {
      try {
        onSaved(await updateProfile(toProfileInput(draft)))
      } catch (error) {
        setFeedback(errorMessage(error))
      }
    })
  }

  return (
    <form className={editing ? 'space-y-5' : 'mt-8 space-y-5'} onSubmit={handleSubmit}>
      {profile && (
        <InputField
          className="opacity-70"
          id="profile-email"
          label="Email address"
          readOnly
          type="email"
          value={profile.email}
        />
      )}
      <fieldset className="min-w-0 space-y-5" disabled={isPending}>
        <ProfileFields
          errors={errors}
          onChange={updateField}
          phoneRequired={editing}
          prefix="profile"
          values={draft}
        />
      </fieldset>
      {feedback && (
        <FeedbackToast message={feedback} onDismiss={() => setFeedback('')} type="error" />
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          className="flex-1 px-5 py-3.5"
          disabled={isPending}
          type="submit"
          variant={editing ? 'primary' : 'vip'}
        >
          {isPending ? 'Saving profile…' : editing ? 'Save profile' : 'Save and continue'}
        </Button>
        {onCancel && (
          <Button className="flex-1 px-5 py-3.5" disabled={isPending} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
