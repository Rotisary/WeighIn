import { vi } from 'vitest'

export interface MockRequest {
  method: string
  path: string
  query: URLSearchParams
  body: unknown
}

type Reply = { status?: number; body?: unknown }
type Handler = Reply | ((request: MockRequest) => Reply)

/**
 * Stubs fetch with handlers keyed by "METHOD /api/v1/path/". Unknown requests
 * answer 404 in the backend's error shape. Returns the list of calls made.
 */
export function mockApi(handlers: Record<string, Handler>): MockRequest[] {
  const calls: MockRequest[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, 'http://localhost')
      const method = init?.method ?? 'GET'
      const request: MockRequest = {
        method,
        path: url.pathname,
        query: url.searchParams,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      }
      calls.push(request)
      const handler = handlers[`${method} ${url.pathname}`]
      const reply: Reply = handler
        ? typeof handler === 'function'
          ? handler(request)
          : handler
        : { status: 404, body: { error: { code: 'not_found', message: 'Not found.', details: {} } } }
      const status = reply.status ?? 200
      return new Response(status === 204 ? null : JSON.stringify(reply.body ?? {}), { status })
    }),
  )
  return calls
}

export function page<T>(results: T[], count = results.length) {
  return { count, next: null, previous: null, results }
}
