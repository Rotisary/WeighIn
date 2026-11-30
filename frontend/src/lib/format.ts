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
