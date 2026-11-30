// The only place the frontend talks HTTP. Paths are relative to /api/v1 and keep
// Django's trailing slash, so the Vite dev proxy forwards them to the backend.

const API_BASE = '/api/v1'

const UNEXPECTED_MESSAGE = 'Something went wrong. Please try again.'
const NETWORK_MESSAGE = 'Cannot reach the server.'

export type QueryValue = string | number | boolean | null | undefined

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, QueryValue>
  body?: unknown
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

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', query, body } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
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
