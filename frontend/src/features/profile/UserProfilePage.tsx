import { useState, type MouseEventHandler } from 'react'
import Button from '../../components/ui/Button'
import FeedbackToast from '../../components/ui/FeedbackToast'
import StatusPanel from '../../components/ui/StatusPanel'
import { useResource } from '../../hooks/useResource'
import { getProfile } from './api'
import ProfileForm from './ProfileForm'
import type { UserProfileResponse } from './types'

interface UserProfilePageProps {
  onBackToEvents: MouseEventHandler<HTMLAnchorElement>
  onLogout: () => void
}

function ProfileDetails({ profile }: { profile: UserProfileResponse }) {
  const details = [
    ['Full name', profile.full_name],
    ['Email address', profile.email],
    ['Phone number', profile.phone_number],
    ['Gender', profile.gender],
    ['Address', profile.address],
  ]

  return (
    <dl className="grid gap-5 sm:grid-cols-2">
      {details.map(([label, value]) => (
        <div
          className={`rounded-2xl border border-border/70 bg-surface/45 p-4 ${label === 'Address' ? 'sm:col-span-2' : ''}`}
          key={label}
        >
          <dt className="text-sm font-medium text-ink-muted">{label}</dt>
          <dd className="mt-2 font-semibold whitespace-pre-wrap wrap-anywhere">
            {value?.trim() || 'Not provided'}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export default function UserProfilePage({ onBackToEvents, onLogout }: UserProfilePageProps) {
  const {
    data: profile,
    error,
    isLoading,
    refresh,
    updateData,
  } = useResource<UserProfileResponse | null>(getProfile, null)
  const [isEditing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')

  function handleSaved(updated: UserProfileResponse) {
    updateData(() => updated)
    setEditing(false)
    setNotice('Your profile has been updated.')
  }

  return (
    <section aria-labelledby="profile-heading" className="mx-auto max-w-3xl">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-sm font-semibold uppercase tracking-[0.2em] text-primary">
            Account settings
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl" id="profile-heading">
            My Profile
          </h1>
        </div>
        <a
          className="rounded-full border border-border px-4 py-2 text-sm font-semibold transition hover:border-primary hover:text-primary"
          href="/user/home"
          onClick={onBackToEvents}
        >
          Back to events
        </a>
      </div>
      <div className="glass-card space-y-6 rounded-3xl p-6 sm:p-8">
        {isLoading && <StatusPanel message="Loading your profile…" type="loading" />}
        {error && <StatusPanel message={error} onRetry={() => void refresh()} type="error" />}
        {profile &&
          (isEditing ? (
            <ProfileForm
              onCancel={() => setEditing(false)}
              onSaved={handleSaved}
              profile={profile}
            />
          ) : (
            <ProfileDetails profile={profile} />
          ))}
        {notice && (
          <FeedbackToast message={notice} onDismiss={() => setNotice('')} type="success" />
        )}
        <div className="flex flex-wrap gap-3 border-t border-border/70 pt-6">
          {!isEditing && profile && (
            <Button
              className="flex-1 px-5 py-3.5"
              onClick={() => {
                setNotice('')
                setEditing(true)
              }}
              variant="primary"
            >
              Edit profile
            </Button>
          )}
          <Button className="flex-1 px-5 py-3.5" onClick={onLogout} variant="danger">
            Sign out
          </Button>
        </div>
      </div>
    </section>
  )
}
