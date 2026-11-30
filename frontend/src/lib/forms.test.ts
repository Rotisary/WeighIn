import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/api/client'

import { applyApiErrors } from './forms'

type Values = { current_password: string; new_password: string }
const FIELDS = ['current_password', 'new_password'] as const

describe('applyApiErrors', () => {
  it('puts field errors under their fields', () => {
    const setError = vi.fn()
    const error = new ApiError(400, 'validation_error', 'Invalid input.', {
      current_password: ['Current password is incorrect.'],
      new_password: ['This password is too short.', 'This password is too common.'],
    })

    const message = applyApiErrors<Values>(error, setError, FIELDS)

    expect(message).toBeNull()
    expect(setError).toHaveBeenCalledWith('current_password', {
      type: 'server',
      message: 'Current password is incorrect.',
    })
    expect(setError).toHaveBeenCalledWith('new_password', {
      type: 'server',
      message: 'This password is too short. This password is too common.',
    })
  })

  it('returns errors for unknown fields as the form message', () => {
    const setError = vi.fn()
    const error = new ApiError(400, 'validation_error', 'Invalid input.', {
      non_field_errors: ['Something about the whole form.'],
    })

    expect(applyApiErrors<Values>(error, setError, FIELDS)).toBe('Something about the whole form.')
    expect(setError).not.toHaveBeenCalled()
  })

  it('returns the API message for other errors', () => {
    const error = new ApiError(409, 'workflow_conflict', 'Not allowed in this status.')
    expect(applyApiErrors<Values>(error, vi.fn(), FIELDS)).toBe('Not allowed in this status.')
  })

  it('returns a generic message for unknown failures', () => {
    expect(applyApiErrors<Values>(new Error('boom'), vi.fn(), FIELDS)).toBe(
      'Something went wrong. Please try again.',
    )
  })
})
