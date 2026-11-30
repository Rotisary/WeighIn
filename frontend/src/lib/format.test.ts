import { describe, expect, it } from 'vitest'

import { formatDate } from './format'

describe('formatDate', () => {
  it('formats API dates and date-times as day, short month, year', () => {
    expect(formatDate('2026-11-29')).toBe('29 Nov 2026')
    expect(formatDate('2026-01-15T09:00:00Z')).toBe('15 Jan 2026')
  })

  it('shows a dash for missing or unreadable values', () => {
    expect(formatDate(null)).toBe('-')
    expect(formatDate('')).toBe('-')
    expect(formatDate('not a date')).toBe('-')
  })
})
