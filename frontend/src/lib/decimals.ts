// Weights and percentages arrive and leave as decimal strings with up to two
// places. The one client-side calculation (the net-weight preview) works in
// whole hundredths so no floating-point rounding can creep in.

const TWO_PLACES = /^\d+(\.\d{1,2})?$/

/** "6000.5" becomes 600050; anything that is not a plain two-place decimal is null. */
export function toHundredths(value: string): number | null {
  const text = value.trim()
  if (!TWO_PLACES.test(text)) {
    return null
  }
  const [whole, fraction = ''] = text.split('.')
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

/** 450000 becomes "4500.00". */
export function fromHundredths(value: number): string {
  const whole = Math.floor(value / 100)
  const fraction = String(value % 100).padStart(2, '0')
  return `${whole}.${fraction}`
}

export function isTwoPlaceDecimal(value: string): boolean {
  return toHundredths(value) !== null
}

/** Gross minus tare, or null while the inputs are incomplete or tare is not below gross. */
export function netWeightPreview(gross: string, tare: string): string | null {
  const grossValue = toHundredths(gross)
  const tareValue = toHundredths(tare)
  if (grossValue === null || tareValue === null || tareValue >= grossValue) {
    return null
  }
  return fromHundredths(grossValue - tareValue)
}
