import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { CURRENT_USER_KEY } from '@/auth/useAuth'

import type { User } from './auth'
import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type UserCreateInput = components['schemas']['UserCreateRequest']
export type UserUpdateInput = components['schemas']['PatchedUserUpdateRequest']

export const userKeys = {
  all: ['users'] as const,
  list: (query: Record<string, string | number>) => ['users', 'list', query] as const,
  detail: (id: number) => ['users', id] as const,
}

export function useUsers(query: Record<string, string | number>) {
  return useQuery({
    queryKey: userKeys.list(query),
    queryFn: () => apiRequest<Paginated<User>>('/users/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function useUser(id: number) {
  return useQuery({
    queryKey: userKeys.detail(id),
    queryFn: () => apiRequest<User>(`/users/${id}/`),
  })
}

/** User changes refresh the user lists and, when it is the signed-in account, its profile. */
function useRefreshUsers() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: userKeys.all }),
      queryClient.invalidateQueries({ queryKey: CURRENT_USER_KEY }),
    ])
}

export function useCreateUser() {
  const refresh = useRefreshUsers()
  return useMutation({
    mutationFn: (input: UserCreateInput) => apiRequest<User>('/users/', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useUpdateUser(id: number) {
  const refresh = useRefreshUsers()
  return useMutation({
    mutationFn: (input: UserUpdateInput) => apiRequest<User>(`/users/${id}/`, { method: 'PATCH', body: input }),
    onSuccess: refresh,
  })
}

export function useDeactivateUser() {
  const refresh = useRefreshUsers()
  return useMutation({
    mutationFn: (id: number) => apiRequest<User>(`/users/${id}/deactivate/`, { method: 'POST' }),
    onSuccess: refresh,
  })
}
