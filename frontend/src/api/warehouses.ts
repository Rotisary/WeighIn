import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type Warehouse = components['schemas']['Warehouse']
export type WarehouseInput = components['schemas']['WarehouseRequest']
export type WarehouseIntake = components['schemas']['WarehouseIntake']
export type WarehouseInventory = components['schemas']['WarehouseInventory']
export type WarehouseInventoryItem = components['schemas']['WarehouseInventoryItem']
export type InventoryLine = components['schemas']['InventoryLine']
export type IntakeInput = components['schemas']['WarehouseIntakeCreateRequest']

export const warehouseKeys = {
  all: ['warehouses'] as const,
  list: (query: Record<string, string | number>) => ['warehouses', 'list', query] as const,
  detail: (id: number) => ['warehouses', id] as const,
  intakes: (id: number, page: number) => ['warehouses', id, 'intakes', page] as const,
  inventory: (id: number) => ['warehouses', id, 'inventory'] as const,
  report: (query: Record<string, string | number>) => ['warehouses', 'inventory-report', query] as const,
}

export function useWarehouses(query: Record<string, string | number>, enabled = true) {
  return useQuery({
    queryKey: warehouseKeys.list(query),
    queryFn: () => apiRequest<Paginated<Warehouse>>('/warehouses/', { query }),
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useWarehouse(id: number) {
  return useQuery({
    queryKey: warehouseKeys.detail(id),
    queryFn: () => apiRequest<Warehouse>(`/warehouses/${id}/`),
  })
}

export function useWarehouseIntakes(id: number, page: number) {
  return useQuery({
    queryKey: warehouseKeys.intakes(id, page),
    queryFn: () =>
      apiRequest<Paginated<WarehouseIntake>>(`/warehouses/${id}/intakes/`, { query: { page } }),
    placeholderData: keepPreviousData,
  })
}

export function useWarehouseInventory(id: number) {
  return useQuery({
    queryKey: warehouseKeys.inventory(id),
    queryFn: () => apiRequest<WarehouseInventory>(`/warehouses/${id}/inventory/`),
  })
}

/** Admin only: stock per warehouse and crop. */
export function useInventoryReport(query: Record<string, string | number>) {
  return useQuery({
    queryKey: warehouseKeys.report(query),
    queryFn: () => apiRequest<InventoryLine[]>('/reports/inventory/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function useCreateWarehouse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: WarehouseInput) =>
      apiRequest<Warehouse>('/warehouses/', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
  })
}

export function useUpdateWarehouse(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: WarehouseInput) =>
      apiRequest<Warehouse>(`/warehouses/${id}/`, { method: 'PATCH', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
  })
}

export function useDeactivateWarehouse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest<Warehouse>(`/warehouses/${id}/deactivate/`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: warehouseKeys.all }),
  })
}

export function useRecordIntake(reference: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: IntakeInput) =>
      apiRequest<WarehouseIntake>(`/deliveries/${encodeURIComponent(reference)}/warehouse-intake/`, {
        method: 'POST',
        body: input,
      }),
    // Not awaited: a receiving officer may lose sight of the delivery once it is
    // STORED, so the form navigates away before the refetch can report it missing.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['deliveries'] })
      void queryClient.invalidateQueries({ queryKey: warehouseKeys.all })
      void queryClient.invalidateQueries({ queryKey: ['farmers'] })
    },
  })
}
