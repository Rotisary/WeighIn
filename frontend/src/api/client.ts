// The only place the frontend talks HTTP. Paths are relative to /api/v1 and keep
// Django's trailing slash, so the Vite dev proxy forwards them to the backend.

import { clearTokens, getAccessToken, getRefreshToken, setAccessToken } from '@/auth/tokens'

const API_BASE = '/api/v1'
const LOGIN_PATH = '/auth/login/'
const REFRESH_PATH = '/auth/token/refresh/'

const UNEXPECTED_MESSAGE = 'Something went wrong. Please try again.'
const NETWORK_MESSAGE = 'Cannot reach the server.'

export type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, QueryValue>
  body?: unknown
  /** `blob` for file downloads (for example the CSV export); JSON otherwise. */
  responseType?: 'json' | 'blob'
}

/** Every failed request becomes one ApiError, shaped like the backend's error body. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly details: Record<string, unknown>

  constructor(status: number, code: string, message: string, details: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) {
      continue
    }
    params.append(key, String(value))
  }
  const search = params.toString()
  return `${API_BASE}${path}${search ? `?${search}` : ''}`
}

let sessionExpiredHandler: (() => void) | null = null
let refreshInFlight: Promise<void> | null = null

/** Called once when a signed-in session can no longer be refreshed. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler
}

/**
 * Sends a request with the access token. A 401 on a signed-in request refreshes
 * the access token once and retries; if the refresh token is rejected too, the
 * session ends (tokens cleared, handler called) and the original 401 is thrown.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const isAuthCall = path === LOGIN_PATH || path === REFRESH_PATH
  try {
    return await send<T>(path, options, !isAuthCall)
  } catch (error) {
    const refreshToken = getRefreshToken()
    if (isAuthCall || refreshToken === null || !isUnauthorized(error)) {
      throw error
    }
    await refreshOrExpire(refreshToken, error)
    try {
      return await send<T>(path, options, true)
    } catch (retryError) {
      if (isUnauthorized(retryError)) {
        expireSession()
      }
      throw retryError
    }
  }
}

async function refreshOrExpire(refreshToken: string, originalError: unknown): Promise<void> {
  refreshInFlight ??= send<{ access: string }>(
    REFRESH_PATH,
    { method: 'POST', body: { refresh: refreshToken } },
    false,
  )
    .then((data) => setAccessToken(data.access))
    .finally(() => {
      refreshInFlight = null
    })
  try {
    await refreshInFlight
  } catch (refreshError) {
    if (refreshError instanceof ApiError && (refreshError.status === 400 || refreshError.status === 401)) {
      expireSession()
      throw originalError
    }
    throw refreshError
  }
}

function expireSession(): void {
  clearTokens()
  sessionExpiredHandler?.()
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}

async function send<T>(path: string, options: RequestOptions, withToken: boolean): Promise<T> {
  const { method = 'GET', query, body, responseType = 'json' } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  const accessToken = withToken ? getAccessToken() : null
  if (accessToken !== null) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'network_error', NETWORK_MESSAGE)
  }

  if (!response.ok) {
    throw await toApiError(response)
  }
  if (response.status === 204) {
    return undefined as T
  }
  if (responseType === 'blob') {
    return (await response.blob()) as T
  }
  return (await response.json()) as T
}

interface BackendError {
  code: string
  message: string
  details?: unknown
}

async function toApiError(response: Response): Promise<ApiError> {
  const error = readBackendError(await readJson(response))
  if (error === null) {
    return new ApiError(response.status, 'unexpected_error', UNEXPECTED_MESSAGE)
  }
  const details = isRecord(error.details) ? error.details : {}
  return new ApiError(response.status, error.code, error.message, details)
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function readBackendError(data: unknown): BackendError | null {
  if (!isRecord(data) || !isRecord(data.error)) {
    return null
  }
  const { code, message, details } = data.error
  if (typeof code !== 'string' || typeof message !== 'string') {
    return null
  }
  return { code, message, details }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
