import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'

import { ApiError } from '@/api/client'

const GENERIC_MESSAGE = 'Something went wrong. Please try again.'

/**
 * Puts the API's field errors (`error.details` of a 400) under the matching form
 * fields. Returns the message to show above the form, or null when every error
 * found a field.
 */
export function applyApiErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
): string | null {
  if (!(error instanceof ApiError)) {
    return GENERIC_MESSAGE
  }
  if (error.code !== 'validation_error') {
    return error.message
  }

  const unmatched: string[] = []
  for (const [key, value] of Object.entries(error.details)) {
    const message = joinMessages(value)
    if ((fields as readonly string[]).includes(key)) {
      setError(key as Path<T>, { type: 'server', message })
    } else if (message) {
      unmatched.push(message)
    }
  }
  if (unmatched.length > 0) {
    return unmatched.join(' ')
  }
  return Object.keys(error.details).length > 0 ? null : error.message
}

function joinMessages(value: unknown): string {
  if (typeof value === 'string') {
    return value
  }
  if (Array.isArray(value)) {
    return value.filter((item) => typeof item === 'string').join(' ')
  }
  return ''
}
