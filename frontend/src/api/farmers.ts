import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type Farmer = components['schemas']['Farmer']
export type FarmerInput = components['schemas']['FarmerRequest']
export type FarmerTotals = components['schemas']['FarmerTotals']
export type Gender = components['schemas']['GenderEnum']
export type Delivery = components['schemas']['Delivery']
export type FarmerPayment = components['schemas']['FarmerPayment']

export const GENDER_LABELS: Record<Gender, string> = { MALE: 'Male', FEMALE: 'Female' }

export const farmerKeys = {
  all: ['farmers'] as const,
  list: (query: Record<string, string | number>) => ['farmers', 'list', query] as const,
  detail: (id: number) => ['farmers', id] as const,
  summary: (id: number) => ['farmers', id, 'summary'] as const,
  deliveries: (id: number, page: number) => ['farmers', id, 'deliveries', page] as const,
  payments: (id: number, page: number) => ['farmers', id, 'payments', page] as const,
}

export function useFarmers(query: Record<string, string | number>) {
  return useQuery({
    queryKey: farmerKeys.list(query),
    queryFn: () => apiRequest<Paginated<Farmer>>('/farmers/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function useFarmer(id: number, enabled = true) {
  return useQuery({
    queryKey: farmerKeys.detail(id),
    queryFn: () => apiRequest<Farmer>(`/farmers/${id}/`),
    enabled,
  })
}

/** Admin only: delivery and payment totals. */
export function useFarmerSummary(id: number, enabled: boolean) {
  return useQuery({
    queryKey: farmerKeys.summary(id),
    queryFn: () => apiRequest<FarmerTotals>(`/farmers/${id}/summary/`),
    enabled,
  })
}

/** Admin only. */
export function useFarmerDeliveries(id: number, page: number, enabled: boolean) {
  return useQuery({
    queryKey: farmerKeys.deliveries(id, page),
    queryFn: () => apiRequest<Paginated<Delivery>>(`/farmers/${id}/deliveries/`, { query: { page } }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

/** Admin only. */
export function useFarmerPayments(id: number, page: number, enabled: boolean) {
  return useQuery({
    queryKey: farmerKeys.payments(id, page),
    queryFn: () =>
      apiRequest<Paginated<FarmerPayment>>(`/farmers/${id}/payments/`, { query: { page } }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useCreateFarmer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: FarmerInput) =>
      apiRequest<Farmer>('/farmers/', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: farmerKeys.all }),
  })
}

export function useUpdateFarmer(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: FarmerInput) =>
      apiRequest<Farmer>(`/farmers/${id}/`, { method: 'PATCH', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: farmerKeys.all }),
  })
}

export function useDeactivateFarmer() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest<Farmer>(`/farmers/${id}/deactivate/`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: farmerKeys.all }),
  })
}
