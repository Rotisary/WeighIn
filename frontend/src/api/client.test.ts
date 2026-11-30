import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiRequest, buildUrl } from './client'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function mockFetch(response: Response | Error) {
  const fetchMock = vi.fn(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

async function catchApiError(promise: Promise<unknown>): Promise<ApiError> {
  try {
    await promise
  } catch (error) {
    if (error instanceof ApiError) {
      return error
    }
    throw error
  }
  throw new Error('Expected the request to fail')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildUrl', () => {
  it('prefixes /api/v1 and keeps the trailing slash', () => {
    expect(buildUrl('/auth/me/')).toBe('/api/v1/auth/me/')
  })

  it('encodes query values and drops empty ones', () => {
    const url = buildUrl('/deliveries/', {
      search: 'DEL-2026 00001',
      page: 2,
      is_active: true,
      status: undefined,
      crop: null,
    })
    expect(url).toBe('/api/v1/deliveries/?search=DEL-2026+00001&page=2&is_active=true')
  })
})

describe('apiRequest', () => {
  it('returns the parsed JSON body on success', async () => {
    const fetchMock = mockFetch(jsonResponse(200, { id: 1, email: 'admin@example.com' }))

    const data = await apiRequest<{ id: number }>('/auth/me/')

    expect(data).toEqual({ id: 1, email: 'admin@example.com' })
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/me/', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      body: undefined,
    })
  })

  it('sends a JSON body with its content type', async () => {
    const fetchMock = mockFetch(jsonResponse(201, { id: 7 }))

    await apiRequest('/crops/', { method: 'POST', body: { name: 'Maize' } })

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/crops/', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: '{"name":"Maize"}',
    })
  })

  it('resolves undefined for 204 No Content', async () => {
    mockFetch(new Response(null, { status: 204 }))

    await expect(apiRequest('/something/', { method: 'POST' })).resolves.toBeUndefined()
  })

  it('turns a validation error into an ApiError with field details', async () => {
    mockFetch(
      jsonResponse(400, {
        error: {
          code: 'validation_error',
          message: 'Invalid input.',
          details: { tare_weight: ['Tare weight must be less than gross weight.'] },
        },
      }),
    )

    const error = await catchApiError(apiRequest('/deliveries/DEL-2026-00001/weighing/'))

    expect(error.status).toBe(400)
    expect(error.code).toBe('validation_error')
    expect(error.message).toBe('Invalid input.')
    expect(error.details).toEqual({
      tare_weight: ['Tare weight must be less than gross weight.'],
    })
  })

  it('keeps the code and message of a workflow conflict', async () => {
    mockFetch(
      jsonResponse(409, {
        error: {
          code: 'workflow_conflict',
          message: 'Only weighed deliveries can be inspected.',
          details: {},
        },
      }),
    )

    const error = await catchApiError(apiRequest('/deliveries/DEL-2026-00001/quality-assessment/'))

    expect(error.status).toBe(409)
    expect(error.code).toBe('workflow_conflict')
    expect(error.message).toBe('Only weighed deliveries can be inspected.')
    expect(error.details).toEqual({})
  })

  it('treats an HTML error page as an unexpected error', async () => {
    mockFetch(new Response('<h1>Server Error (500)</h1>', { status: 500 }))

    const error = await catchApiError(apiRequest('/auth/me/'))

    expect(error.status).toBe(500)
    expect(error.code).toBe('unexpected_error')
    expect(error.message).toBe('Something went wrong. Please try again.')
  })

  it('treats an empty proxy error as an unexpected error', async () => {
    mockFetch(new Response('', { status: 502 }))

    const error = await catchApiError(apiRequest('/auth/me/'))

    expect(error.status).toBe(502)
    expect(error.code).toBe('unexpected_error')
  })

  it('turns a failed fetch into a network error', async () => {
    mockFetch(new TypeError('Failed to fetch'))

    const error = await catchApiError(apiRequest('/auth/me/'))

    expect(error.status).toBe(0)
    expect(error.code).toBe('network_error')
    expect(error.message).toBe('Cannot reach the server.')
  })
})
