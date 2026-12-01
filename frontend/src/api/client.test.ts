import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getAccessToken, getRefreshToken, setTokens } from '@/auth/tokens'

import { ApiError, apiRequest, buildUrl, setSessionExpiredHandler } from './client'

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

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
  setSessionExpiredHandler(null)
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

const unauthorized = () =>
  jsonResponse(401, {
    error: { code: 'token_not_valid', message: 'Given token not valid for any token type', details: {} },
  })

type FetchCall = [string, RequestInit]

function authHeader(call: FetchCall): string | undefined {
  return (call[1].headers as Record<string, string>).Authorization
}

describe('apiRequest authentication', () => {
  it('sends the access token as a bearer header', async () => {
    setTokens({ access: 'access-1', refresh: 'refresh-1' })
    const fetchMock = mockFetch(jsonResponse(200, {}))

    await apiRequest('/auth/me/')

    expect(authHeader(fetchMock.mock.calls[0] as unknown as FetchCall)).toBe('Bearer access-1')
  })

  it('refreshes once on a 401 and retries with the new token', async () => {
    setTokens({ access: 'expired', refresh: 'refresh-1' })
    const fetchMock = vi.fn((url: string, init: RequestInit) => {
      if (url === '/api/v1/auth/token/refresh/') {
        expect(init.body).toBe('{"refresh":"refresh-1"}')
        return Promise.resolve(jsonResponse(200, { access: 'access-2' }))
      }
      const auth = (init.headers as Record<string, string>).Authorization
      return Promise.resolve(auth === 'Bearer access-2' ? jsonResponse(200, { id: 1 }) : unauthorized())
    })
    vi.stubGlobal('fetch', fetchMock)

    const data = await apiRequest('/auth/me/')

    expect(data).toEqual({ id: 1 })
    expect(getAccessToken()).toBe('access-2')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('shares one refresh between parallel 401s', async () => {
    setTokens({ access: 'expired', refresh: 'refresh-1' })
    let refreshCalls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        if (url === '/api/v1/auth/token/refresh/') {
          refreshCalls += 1
          return Promise.resolve(jsonResponse(200, { access: 'access-2' }))
        }
        const auth = (init.headers as Record<string, string>).Authorization
        return Promise.resolve(auth === 'Bearer access-2' ? jsonResponse(200, {}) : unauthorized())
      }),
    )

    await Promise.all([apiRequest('/auth/me/'), apiRequest('/farmers/'), apiRequest('/crops/')])

    expect(refreshCalls).toBe(1)
  })

  it('ends the session when the refresh token is rejected', async () => {
    setTokens({ access: 'expired', refresh: 'expired-refresh' })
    const onExpired = vi.fn()
    setSessionExpiredHandler(onExpired)
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(unauthorized())))

    const error = await catchApiError(apiRequest('/auth/me/'))

    expect(error.status).toBe(401)
    expect(onExpired).toHaveBeenCalledTimes(1)
    expect(getAccessToken()).toBeNull()
    expect(getRefreshToken()).toBeNull()
  })

  it('keeps the session when the refresh fails for a network reason', async () => {
    setTokens({ access: 'expired', refresh: 'refresh-1' })
    const onExpired = vi.fn()
    setSessionExpiredHandler(onExpired)
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url === '/api/v1/auth/token/refresh/'
          ? Promise.reject(new TypeError('Failed to fetch'))
          : Promise.resolve(unauthorized()),
      ),
    )

    const error = await catchApiError(apiRequest('/auth/me/'))

    expect(error.code).toBe('network_error')
    expect(onExpired).not.toHaveBeenCalled()
    expect(getRefreshToken()).toBe('refresh-1')
  })

  it('never refreshes or sends a token for a login attempt', async () => {
    setTokens({ access: 'access-1', refresh: 'refresh-1' })
    const onExpired = vi.fn()
    setSessionExpiredHandler(onExpired)
    const fetchMock = mockFetch(
      jsonResponse(401, {
        error: { code: 'no_active_account', message: 'No active account found.', details: {} },
      }),
    )

    const error = await catchApiError(
      apiRequest('/auth/login/', { method: 'POST', body: { email: 'a@b.c', password: 'x' } }),
    )

    expect(error.code).toBe('no_active_account')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(authHeader(fetchMock.mock.calls[0] as unknown as FetchCall)).toBeUndefined()
    expect(onExpired).not.toHaveBeenCalled()
  })

  it('does not end a session that never existed', async () => {
    const onExpired = vi.fn()
    setSessionExpiredHandler(onExpired)
    const fetchMock = mockFetch(unauthorized())

    await catchApiError(apiRequest('/auth/me/'))

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(onExpired).not.toHaveBeenCalled()
  })
})

describe('apiRequest file downloads', () => {
  it('returns a blob with the bearer token when asked for one', async () => {
    setTokens({ access: 'access-1', refresh: 'refresh-1' })
    const fetchMock = mockFetch(new Response('delivery_reference\nDEL-2026-00001\n', { status: 200 }))

    const blob = await apiRequest<Blob>('/reports/deliveries/export/', { query: { crop: 1 }, responseType: 'blob' })

    expect(await blob.text()).toBe('delivery_reference\nDEL-2026-00001\n')
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/v1/reports/deliveries/export/?crop=1')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer access-1')
  })

  it('still turns an error body into an ApiError', async () => {
    mockFetch(jsonResponse(400, { error: { code: 'validation_error', message: 'Invalid input.', details: { date_from: ['Enter a valid date.'] } } }))

    const error = await catchApiError(apiRequest('/reports/deliveries/export/', { responseType: 'blob' }))

    expect(error.status).toBe(400)
    expect(error.details).toEqual({ date_from: ['Enter a valid date.'] })
  })
})
