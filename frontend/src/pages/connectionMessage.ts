import { ApiError } from '@/api/client'

export interface ConnectionMessage {
  kind: 'success' | 'error'
  text: string
}

const BACKEND_DOWN =
  'The API is not responding. Is the backend running on port 8000?'

/**
 * What the start page says after checking the API. A 401 is good news here:
 * the request reached Django, which answered that nobody is signed in.
 * With the backend stopped, the Vite proxy answers with an empty 5xx, so that
 * counts as "not responding" just like a failed fetch.
 */
export function connectionMessage(error: unknown): ConnectionMessage {
  if (error === null) {
    return { kind: 'success', text: 'API reachable.' }
  }
  if (!(error instanceof ApiError)) {
    return { kind: 'error', text: 'Something went wrong. Please try again.' }
  }
  if (error.status === 401) {
    return { kind: 'success', text: 'API reachable. You are not signed in.' }
  }
  if (error.code === 'network_error' || (error.code === 'unexpected_error' && error.status >= 500)) {
    return { kind: 'error', text: BACKEND_DOWN }
  }
  return { kind: 'error', text: error.message }
}
