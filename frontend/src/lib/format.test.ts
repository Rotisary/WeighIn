import { describe, expect, it } from 'vitest'

import { formatCount, formatDate, formatKg, formatNaira } from './format'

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

describe('formatKg and formatNaira', () => {
  it('formats API decimal strings with two decimals and grouping', () => {
    expect(formatKg('4500.00')).toBe('4,500.00 kg')
    expect(formatKg('0.5')).toBe('0.50 kg')
    expect(formatNaira('2250000.00')).toBe('₦2,250,000.00')
    expect(formatNaira(500)).toBe('₦500.00')
  })

  it('shows a dash when there is no value', () => {
    expect(formatKg(null)).toBe('-')
    expect(formatNaira(undefined)).toBe('-')
    expect(formatKg('abc')).toBe('-')
  })

  it('groups whole counts', () => {
    expect(formatCount(1284)).toBe('1,284')
  })
})
