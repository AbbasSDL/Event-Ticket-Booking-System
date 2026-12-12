import type { AccountRole } from '../../types/account'
import type { ProfileInput, UserProfileResponse } from '../profile/types'

export interface LoginResponse {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  role: AccountRole
  profile_complete: boolean
}

export interface AuthCredentials {
  email: string
  password: string
}

export interface RegisterInput extends AuthCredentials, ProfileInput {
  phone_number: string
}

export interface RegisterResponse extends UserProfileResponse {
  full_name: string
  phone_number: string
  role: 'user'
}
