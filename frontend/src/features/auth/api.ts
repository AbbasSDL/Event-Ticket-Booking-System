import { invalidResponse } from '../../services/apiError'
import { request } from '../../services/http'
import { isPositiveInteger, isRecord } from '../../services/validation'
import { isProfile } from '../profile/api'
import type { AuthCredentials, LoginResponse, RegisterInput, RegisterResponse } from './types'

function isLogin(value: unknown): value is LoginResponse {
  return (
    isRecord(value) &&
    typeof value.access_token === 'string' &&
    value.access_token.length > 0 &&
    value.token_type === 'bearer' &&
    isPositiveInteger(value.expires_in) &&
    (value.role === 'user' || value.role === 'admin') &&
    typeof value.profile_complete === 'boolean'
  )
}

function isRegistration(value: unknown): value is RegisterResponse {
  return (
    isProfile(value) &&
    typeof value.full_name === 'string' &&
    typeof value.phone_number === 'string' &&
    value.role === 'user'
  )
}

export async function login(
  credentials: AuthCredentials,
  signal?: AbortSignal,
): Promise<LoginResponse> {
  const value = await request('/api/auth/login', {
    method: 'POST',
    auth: false,
    json: credentials,
    signal,
    errorMessage: 'Unable to sign in. Please try again.',
  })
  if (!isLogin(value)) invalidResponse('an invalid login response')
  return value
}

export async function register(
  input: RegisterInput,
  signal?: AbortSignal,
): Promise<RegisterResponse> {
  const value = await request('/api/auth/register', {
    method: 'POST',
    auth: false,
    json: input,
    signal,
    errorMessage: 'Unable to create your account.',
  })
  if (!isRegistration(value)) invalidResponse('an invalid registration response')
  return value
}
