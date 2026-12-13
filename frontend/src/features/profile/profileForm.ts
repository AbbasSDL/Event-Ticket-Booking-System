import type { ProfileInput, UserProfileResponse } from './types'

export interface ProfileDraft {
  fullName: string
  phone: string
  gender: string
  address: string
}

export type ProfileErrors = Partial<Record<keyof ProfileDraft, string>>

export const EMPTY_PROFILE: ProfileDraft = { fullName: '', phone: '', gender: '', address: '' }
export const INDIA_COUNTRY_CODE = '+91'
export const INDIAN_MOBILE_MESSAGE =
  'Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9.'

export const PROFILE_LENGTHS = {
  fullName: 120,
  phone: 10,
  address: 500,
}

export function toPhoneDraft(value: string): string | null {
  const national = value.trim().replace(/^\+91/, '').trim()
  if (national && !/^[0-9](?:[ -]*[0-9])*$/.test(national)) return null
  const digits = national.replace(/[ -]/g, '')
  return digits.length <= PROFILE_LENGTHS.phone ? digits : null
}

function toPhoneInput(value: string): string | null {
  const national = toPhoneDraft(value)
  return national?.length === PROFILE_LENGTHS.phone && /^[6-9]/.test(national)
    ? `${INDIA_COUNTRY_CODE}${national}`
    : null
}

export function toProfileDraft(profile: UserProfileResponse): ProfileDraft {
  return {
    fullName: profile.full_name ?? '',
    phone: toPhoneDraft(profile.phone_number ?? '') ?? '',
    gender: profile.gender ?? '',
    address: profile.address ?? '',
  }
}

export function toProfileInput(draft: ProfileDraft): ProfileInput {
  return {
    full_name: draft.fullName.trim(),
    phone_number: toPhoneInput(draft.phone),
    gender: draft.gender.trim() || null,
    address: draft.address.trim() || null,
  }
}

export function validateProfile(draft: ProfileDraft, phoneRequired: boolean): ProfileErrors {
  const errors: ProfileErrors = {}
  if (!draft.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (draft.phone.trim()) {
    if (!toPhoneInput(draft.phone)) errors.phone = INDIAN_MOBILE_MESSAGE
  } else if (phoneRequired) {
    errors.phone = 'Enter your phone number.'
  }
  return errors
}
