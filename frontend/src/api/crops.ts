import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type Crop = components['schemas']['Crop']
export type CropInput = components['schemas']['CropRequest']

/** Every quantity is in kilograms in the MVP (project-plan decision 5). */
export const UNIT_LABELS: Record<string, string> = { KG: 'Kilogram (kg)' }

export const cropKeys = {
  all: ['crops'] as const,
  list: (query: Record<string, string | number>) => ['crops', 'list', query] as const,
  detail: (id: number) => ['crops', id] as const,
}

export function useCrops(query: Record<string, string | number>, enabled = true) {
  return useQuery({
    queryKey: cropKeys.list(query),
    queryFn: () => apiRequest<Paginated<Crop>>('/crops/', { query }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useCrop(id: number) {
  return useQuery({
    queryKey: cropKeys.detail(id),
    queryFn: () => apiRequest<Crop>(`/crops/${id}/`),
  })
}

export function useCreateCrop() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CropInput) => apiRequest<Crop>('/crops/', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cropKeys.all }),
  })
}

export function useUpdateCrop(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CropInput) =>
      apiRequest<Crop>(`/crops/${id}/`, { method: 'PATCH', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cropKeys.all }),
  })
}

export function useDeactivateCrop() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => apiRequest<Crop>(`/crops/${id}/deactivate/`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: cropKeys.all }),
  })
}
