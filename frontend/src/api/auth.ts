import type { TokenPair } from '@/auth/tokens'

import { apiRequest } from './client'
import type { components } from './schema'

export type User = components['schemas']['User']
export type ChangePasswordInput = components['schemas']['ChangePasswordRequest']

export function login(email: string, password: string): Promise<TokenPair> {
  return apiRequest<TokenPair>('/auth/login/', { method: 'POST', body: { email, password } })
}

export function getCurrentUser(): Promise<User> {
  return apiRequest<User>('/auth/me/')
}

export function changePassword(input: ChangePasswordInput): Promise<void> {
  return apiRequest<void>('/auth/change-password/', { method: 'POST', body: input })
}
