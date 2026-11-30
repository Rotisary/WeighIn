import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/api/client'

const MAX_QUERY_RETRIES = 2

/** Retry server and network failures a little; a 4xx answer will not change on retry. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
    return false
  }
  return failureCount < MAX_QUERY_RETRIES
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetryQuery },
      mutations: { retry: false },
    },
  })
}
