import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type DeliveryReportRow = components['schemas']['DeliveryReportRow']
export type PaymentReport = components['schemas']['PaymentReport']

/** The report's `warehouse` is typed loosely by the schema generator; it is `{id, name}` or null. */
export function reportWarehouseName(row: DeliveryReportRow): string | null {
  const warehouse = row.warehouse as { name?: string } | null
  return warehouse?.name ?? null
}

export const reportKeys = {
  deliveries: (query: Record<string, string | number>) => ['reports', 'deliveries', query] as const,
  payments: (query: Record<string, string | number>) => ['reports', 'payments', query] as const,
}

export function useDeliveryReport(query: Record<string, string | number>) {
  return useQuery({
    queryKey: reportKeys.deliveries(query),
    queryFn: () => apiRequest<Paginated<DeliveryReportRow>>('/reports/deliveries/', { query }),
    placeholderData: keepPreviousData,
  })
}

export function usePaymentReport(query: Record<string, string | number>) {
  return useQuery({
    queryKey: reportKeys.payments(query),
    queryFn: () => apiRequest<PaymentReport>('/reports/payments/', { query }),
    placeholderData: keepPreviousData,
  })
}

/** Downloads the delivery report CSV for the given filters (every matching row, no paging). */
export async function downloadDeliveryReport(filters: Record<string, string | number>): Promise<void> {
  const csv = await apiRequest<Blob>('/reports/deliveries/export/', { query: filters, responseType: 'blob' })
  const url = URL.createObjectURL(csv)
  const link = document.createElement('a')
  link.href = url
  link.download = 'delivery-report.csv'
  document.body.append(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
