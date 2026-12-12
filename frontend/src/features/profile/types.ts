import type { AccountRole } from '../../types/account'

export interface ProfileInput {
  full_name: string
  phone_number: string | null
  gender: string | null
  address: string | null
}

export interface UserProfileResponse extends Omit<ProfileInput, 'full_name'> {
  id: number
  email: string
  full_name: string | null
  role: AccountRole
  created_at: string
}
