import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ApiError, apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type Delivery = components['schemas']['Delivery']
export type DeliveryStatus = components['schemas']['DeliveryStatusEnum']
export type DeliveryInput = components['schemas']['DeliveryCreateRequest']
export type StatusChange = components['schemas']['DeliveryStatusHistory']
export type Weighing = components['schemas']['WeighingRecord']
export type Assessment = components['schemas']['QualityAssessment']
export type Intake = components['schemas']['WarehouseIntake']
export type Payment = components['schemas']['FarmerPayment']
export type WeighingInput = components['schemas']['WeighingCreateRequest']
export type AssessmentInput = components['schemas']['QualityAssessmentCreateRequest']
export type Grade = components['schemas']['QualityGradeEnum']
export type AssessmentResult = components['schemas']['AssessmentResultEnum']

export const GRADE_LABELS: Record<Grade, string> = {
  GRADE_A: 'Grade A',
  GRADE_B: 'Grade B',
  GRADE_C: 'Grade C',
  REJECTED: 'Rejected',
}

export const DELIVERY_STATUSES: DeliveryStatus[] = [
  'REGISTERED',
  'WEIGHED',
  'AWAITING_INSPECTION',
  'ACCEPTED',
  'REJECTED',
  'STORED',
  'RETURNED',
]

export const deliveryKeys = {
  all: ['deliveries'] as const,
  list: (query: Record<string, string | number>) => ['deliveries', 'list', query] as const,
  detail: (reference: string) => ['deliveries', reference] as const,
  part: (reference: string, part: string) => ['deliveries', reference, part] as const,
}

function deliveryPath(reference: string, part = '') {
  return `/deliveries/${encodeURIComponent(reference)}/${part}`
}

/** A record that only exists after a workflow step: null until then (404). */
async function optional<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw error
  }
}

export function useDeliveries(query: Record<string, string | number>) {
  return useQuery({
    queryKey: deliveryKeys.list(query),
    queryFn: () => apiRequest<Paginated<Delivery>>('/deliveries/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function useDelivery(reference: string) {
  return useQuery({
    queryKey: deliveryKeys.detail(reference),
    queryFn: () => apiRequest<Delivery>(deliveryPath(reference)),
  })
}

export function useDeliveryTimeline(reference: string) {
  return useQuery({
    queryKey: deliveryKeys.part(reference, 'timeline'),
    queryFn: () => apiRequest<StatusChange[]>(deliveryPath(reference, 'timeline/')),
  })
}

export function useWeighing(reference: string) {
  return useQuery({
    queryKey: deliveryKeys.part(reference, 'weighing'),
    queryFn: () => optional(apiRequest<Weighing>(deliveryPath(reference, 'weighing/'))),
  })
}

export function useAssessment(reference: string) {
  return useQuery({
    queryKey: deliveryKeys.part(reference, 'assessment'),
    queryFn: () => optional(apiRequest<Assessment>(deliveryPath(reference, 'quality-assessment/'))),
  })
}

export function useIntake(reference: string) {
  return useQuery({
    queryKey: deliveryKeys.part(reference, 'intake'),
    queryFn: () => optional(apiRequest<Intake>(deliveryPath(reference, 'warehouse-intake/'))),
  })
}

/** Admin only: the payment record for a delivery, if one exists. */
export function useDeliveryPayment(reference: string, enabled: boolean) {
  return useQuery({
    queryKey: deliveryKeys.part(reference, 'payment'),
    queryFn: async () => {
      const page = await apiRequest<Paginated<Payment>>('/payments/', { query: { search: reference } })
      return page.results.find((payment) => payment.delivery_reference === reference) ?? null
    },
    enabled,
  })
}

export function useRegisterDelivery() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: DeliveryInput) =>
      apiRequest<Delivery>('/deliveries/', { method: 'POST', body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: deliveryKeys.all }),
  })
}

/** Deliveries awaiting inspection, oldest first (admins and inspectors). */
export function usePendingInspections(page: number) {
  return useQuery({
    queryKey: ['deliveries', 'pending', page] as const,
    queryFn: () =>
      apiRequest<Paginated<Delivery>>('/quality-assessments/pending/', { query: { page } }),
    placeholderData: keepPreviousData,
  })
}

/** After a workflow step, everything about deliveries may have changed. */
function useRefreshDeliveries() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: deliveryKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['farmers'] }),
    ])
}

export function useRecordWeighing(reference: string) {
  const refresh = useRefreshDeliveries()
  return useMutation({
    mutationFn: (input: WeighingInput) =>
      apiRequest<Weighing>(deliveryPath(reference, 'weighing/'), { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useSubmitAssessment(reference: string) {
  const refresh = useRefreshDeliveries()
  return useMutation({
    mutationFn: (input: AssessmentInput) =>
      apiRequest<Assessment>(deliveryPath(reference, 'quality-assessment/'), {
        method: 'POST',
        body: input,
      }),
    onSuccess: refresh,
  })
}

export function useReturnDelivery(reference: string) {
  const refresh = useRefreshDeliveries()
  return useMutation({
    mutationFn: (remarks: string) =>
      apiRequest<Delivery>(deliveryPath(reference, 'return/'), { method: 'POST', body: { remarks } }),
    onSuccess: refresh,
  })
}
