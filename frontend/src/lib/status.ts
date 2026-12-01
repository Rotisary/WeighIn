// One colour (tone) per status, used by every badge in the app
// (frontend specification section 7: consistent semantic colours).

export type Tone = 'neutral' | 'warning' | 'success' | 'danger' | 'muted'

const STATUS: Record<string, { label: string; tone: Tone }> = {
  REGISTERED: { label: 'Registered', tone: 'neutral' },
  WEIGHED: { label: 'Weighed', tone: 'neutral' },
  AWAITING_INSPECTION: { label: 'Awaiting inspection', tone: 'warning' },
  ACCEPTED: { label: 'Accepted', tone: 'success' },
  REJECTED: { label: 'Rejected', tone: 'danger' },
  STORED: { label: 'Stored', tone: 'success' },
  RETURNED: { label: 'Returned', tone: 'muted' },
  PENDING: { label: 'Pending', tone: 'warning' },
  PAID: { label: 'Paid', tone: 'success' },
  PASSED: { label: 'Passed', tone: 'success' },
  FAILED: { label: 'Failed', tone: 'danger' },
}

export function statusLabel(status: string): string {
  return STATUS[status]?.label ?? status
}

export function statusTone(status: string): Tone {
  return STATUS[status]?.tone ?? 'neutral'
}

export function activeLabel(isActive: boolean): { label: string; tone: Tone } {
  return isActive ? { label: 'Active', tone: 'success' } : { label: 'Inactive', tone: 'muted' }
}

export const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-neutral-soft text-neutral-ink',
  warning: 'bg-warning-soft text-warning-ink',
  success: 'bg-success-soft text-success-ink',
  danger: 'bg-danger-soft text-danger-ink',
  muted: 'bg-secondary text-muted-foreground',
}

/** The same tones as chart fills (CSS variables for Recharts). */
export const TONE_FILLS: Record<Tone, string> = {
  neutral: 'var(--neutral-ink)',
  warning: 'var(--warning)',
  success: 'var(--success)',
  danger: 'var(--destructive)',
  muted: 'var(--faint)',
}
