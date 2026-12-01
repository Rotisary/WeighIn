import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type Payment = components['schemas']['FarmerPayment']
export type PaymentTotals = components['schemas']['PaymentTotals']
export type PaymentInput = components['schemas']['FarmerPaymentCreateRequest']

export const paymentKeys = {
  all: ['payments'] as const,
  list: (query: Record<string, string | number>) => ['payments', 'list', query] as const,
  summary: (query: Record<string, string | number>) => ['payments', 'summary', query] as const,
  detail: (reference: string) => ['payments', reference] as const,
}

function paymentPath(reference: string, part = '') {
  return `/payments/${encodeURIComponent(reference)}/${part}`
}

export function usePayments(query: Record<string, string | number>) {
  return useQuery({
    queryKey: paymentKeys.list(query),
    queryFn: () => apiRequest<Paginated<Payment>>('/payments/', { query }),
    placeholderData: keepPreviousData,
  })
}

/** Outstanding and completed totals for the same filters as the list (no page). */
export function usePaymentTotals(query: Record<string, string | number>) {
  return useQuery({
    queryKey: paymentKeys.summary(query),
    queryFn: () => apiRequest<PaymentTotals>('/payments/summary/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function usePayment(reference: string) {
  return useQuery({
    queryKey: paymentKeys.detail(reference),
    queryFn: () => apiRequest<Payment>(paymentPath(reference)),
  })
}

/** A payment changes the payment lists, the delivery's payment card and the farmer's totals. */
function useRefreshPayments() {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: paymentKeys.all }),
      queryClient.invalidateQueries({ queryKey: ['deliveries'] }),
      queryClient.invalidateQueries({ queryKey: ['farmers'] }),
    ])
}

export function useCreatePayment() {
  const refresh = useRefreshPayments()
  return useMutation({
    mutationFn: (input: PaymentInput) => apiRequest<Payment>('/payments/', { method: 'POST', body: input }),
    onSuccess: refresh,
  })
}

export function useMarkPaid() {
  const refresh = useRefreshPayments()
  return useMutation({
    mutationFn: (reference: string) => apiRequest<Payment>(paymentPath(reference, 'mark-paid/'), { method: 'POST' }),
    onSuccess: refresh,
  })
}
