import { keepPreviousData, useQuery } from '@tanstack/react-query'

import { apiRequest } from './client'
import type { components } from './schema'
import type { Paginated } from './types'

export type DashboardOverview = components['schemas']['Dashboard']
export type ActivityEntry = components['schemas']['Activity']

/** Only the dates that are set, as `date_from` / `date_to` query parameters. */
export type Period = { date_from?: string; date_to?: string }

export const dashboardKeys = {
  overview: (period: Period) => ['dashboard', 'overview', period] as const,
  activity: ['dashboard', 'activity'] as const,
}

/** Admin only: totals and chart series, limited to deliveries dated in the period. */
export function useDashboardOverview(period: Period) {
  return useQuery({
    queryKey: dashboardKeys.overview(period),
    queryFn: () => apiRequest<DashboardOverview>('/dashboard/overview/', { query: period }),
    placeholderData: keepPreviousData,
  })
}

/** Admin only: the latest delivery status changes, newest first. */
export function useRecentActivity() {
  return useQuery({
    queryKey: dashboardKeys.activity,
    queryFn: () => apiRequest<Paginated<ActivityEntry>>('/dashboard/activity/'),
  })
}
