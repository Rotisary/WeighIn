import { apiRequest } from './client'
import type { components } from './schema'

export type User = components['schemas']['User']

export function getCurrentUser(): Promise<User> {
  return apiRequest<User>('/auth/me/')
}
