import { describe, expect, it } from 'vitest'

import { ApiError } from '@/api/client'

import { connectionMessage } from './connectionMessage'

describe('connectionMessage', () => {
  it('reports success when the request succeeded', () => {
    expect(connectionMessage(null)).toEqual({ kind: 'success', text: 'API reachable.' })
  })

  it('treats 401 as reachable but signed out', () => {
    const error = new ApiError(401, 'not_authenticated', 'Authentication credentials were not provided.')
    expect(connectionMessage(error)).toEqual({
      kind: 'success',
      text: 'API reachable. You are not signed in.',
    })
  })

  it('reports a stopped backend for a network error', () => {
    const error = new ApiError(0, 'network_error', 'Cannot reach the server.')
    expect(connectionMessage(error)).toEqual({
      kind: 'error',
      text: 'The API is not responding. Is the backend running on port 8000?',
    })
  })

  it('reports a stopped backend for the proxy’s empty 500', () => {
    const error = new ApiError(500, 'unexpected_error', 'Something went wrong. Please try again.')
    expect(connectionMessage(error).text).toBe(
      'The API is not responding. Is the backend running on port 8000?',
    )
  })

  it('shows the API message for any other API error', () => {
    const error = new ApiError(403, 'permission_denied', 'You do not have permission.')
    expect(connectionMessage(error)).toEqual({ kind: 'error', text: 'You do not have permission.' })
  })

  it('falls back to a generic message for unknown errors', () => {
    expect(connectionMessage(new Error('boom'))).toEqual({
      kind: 'error',
      text: 'Something went wrong. Please try again.',
    })
  })
})
