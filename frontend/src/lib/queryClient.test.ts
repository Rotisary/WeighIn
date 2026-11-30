import { describe, expect, it } from 'vitest'

import { ApiError } from '@/api/client'

import { shouldRetryQuery } from './queryClient'

describe('shouldRetryQuery', () => {
  it('never retries a 4xx answer', () => {
    expect(shouldRetryQuery(0, new ApiError(404, 'not_found', 'Not found.'))).toBe(false)
    expect(shouldRetryQuery(0, new ApiError(401, 'not_authenticated', 'No credentials.'))).toBe(
      false,
    )
  })

  it('retries server errors at most twice', () => {
    const error = new ApiError(500, 'unexpected_error', 'Something went wrong.')
    expect(shouldRetryQuery(0, error)).toBe(true)
    expect(shouldRetryQuery(1, error)).toBe(true)
    expect(shouldRetryQuery(2, error)).toBe(false)
  })

  it('retries network errors at most twice', () => {
    const error = new ApiError(0, 'network_error', 'Cannot reach the server.')
    expect(shouldRetryQuery(1, error)).toBe(true)
    expect(shouldRetryQuery(2, error)).toBe(false)
  })
})
