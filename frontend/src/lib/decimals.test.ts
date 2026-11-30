import { describe, expect, it } from 'vitest'

import { fromHundredths, netWeightPreview, toHundredths } from './decimals'

describe('decimal helpers', () => {
  it('reads plain two-place decimals as hundredths', () => {
    expect(toHundredths('6000')).toBe(600000)
    expect(toHundredths('6000.5')).toBe(600050)
    expect(toHundredths(' 0.07 ')).toBe(7)
    expect(toHundredths('1.234')).toBeNull()
    expect(toHundredths('-1')).toBeNull()
    expect(toHundredths('abc')).toBeNull()
    expect(fromHundredths(450000)).toBe('4500.00')
  })

  it('previews gross minus tare exactly', () => {
    expect(netWeightPreview('6000', '1500')).toBe('4500.00')
    expect(netWeightPreview('0.3', '0.1')).toBe('0.20')
    expect(netWeightPreview('1000.10', '999.99')).toBe('0.11')
  })

  it('shows no preview until the inputs make sense', () => {
    expect(netWeightPreview('', '1500')).toBeNull()
    expect(netWeightPreview('1500', '1500')).toBeNull()
    expect(netWeightPreview('1000', '2000')).toBeNull()
  })
})
