import type { ProfileInput, UserProfileResponse } from './types'

export interface ProfileDraft {
  fullName: string
  phone: string
  gender: string
  address: string
}

export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>

export const EMPTY_PROFILE: ProfileDraft = { fullName: '', phone: '', gender: '', address: '' }

export const PROFILE_LENGTHS = {
  fullName: 120,
  phone: 32,
  gender: 80,
  address: 500,
}

export function toProfileDraft(profile: UserProfileResponse): ProfileDraft {
  return {
    fullName: profile.full_name ?? '',
    phone: profile.phone_number ?? '',
    gender: profile.gender ?? '',
    address: profile.address ?? '',
  }
}

export function toProfileInput(draft: ProfileDraft): ProfileInput {
  return {
    full_name: draft.fullName.trim(),
    phone_number: draft.phone.trim() || null,
    gender: draft.gender.trim() || null,
    address: draft.address.trim() || null,
  }
}

export function validateProfile(draft: ProfileDraft, phoneRequired: boolean): ProfileErrors {
  const errors: ProfileErrors = {}
  if (!draft.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (phoneRequired && !draft.phone.trim()) errors.phone = 'Enter your phone number.'
  return errors
}
