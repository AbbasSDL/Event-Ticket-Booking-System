import { invalidResponse } from '../../services/apiError'
import { request } from '../../services/http'
import {
  isDateTime,
  isNullableString,
  isPositiveInteger,
  isRecord,
} from '../../services/validation'
import type { ProfileInput, UserProfileResponse } from './types'

export function isProfile(value: unknown): value is UserProfileResponse {
  return (
    isRecord(value) &&
    isPositiveInteger(value.id) &&
    typeof value.email === 'string' &&
    isNullableString(value.full_name) &&
    isNullableString(value.phone_number) &&
    isNullableString(value.gender) &&
    isNullableString(value.address) &&
    (value.role === 'user' || value.role === 'admin') &&
    isDateTime(value.created_at)
  )
}

export async function getProfile(signal?: AbortSignal): Promise<UserProfileResponse> {
  const value = await request('/api/auth/profile', { signal })
  if (!isProfile(value)) invalidResponse('an invalid profile response')
  return value
}

export async function updateProfile(input: ProfileInput): Promise<UserProfileResponse> {
  const value = await request('/api/auth/profile', { method: 'PUT', json: input })
  if (!isProfile(value)) invalidResponse('an invalid profile response')
  return value
}
