const dateFormat = new Intl.DateTimeFormat('en-NG', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** "2026-01-15T09:00:00Z" or "2026-01-15" becomes "15 Jan 2026". */
export function formatDate(value: string | null | undefined): string {
  if (!value) {
    return '-'
  }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value)
  return Number.isNaN(date.getTime()) ? '-' : dateFormat.format(date)
}

const time = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false })

/** "2026-11-29T16:03:00Z" becomes "29 Nov 2026, 17:03" (local time). */
export function formatDateTime(value: string): string {
  return `${formatDate(value)}, ${time.format(new Date(value))}`
}

const twoDecimals = new Intl.NumberFormat('en-NG', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const wholeNumber = new Intl.NumberFormat('en-NG')

function toNumber(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const number = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(number) ? number : null
}

/** "4500.00" becomes "4,500.00 kg" (display only; the API's value is kept as is). */
export function formatKg(value: string | number | null | undefined): string {
  const number = toNumber(value)
  return number === null ? '-' : `${twoDecimals.format(number)} kg`
}

/** "2250000.00" becomes "₦2,250,000.00". */
export function formatNaira(value: string | number | null | undefined): string {
  const number = toNumber(value)
  return number === null ? '-' : `₦${twoDecimals.format(number)}`
}

export function formatCount(value: number): string {
  return wholeNumber.format(value)
}

/** Today's local date as YYYY-MM-DD, the value a date input expects. */
export function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
