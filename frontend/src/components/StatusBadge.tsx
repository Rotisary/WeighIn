import { activeLabel, statusLabel, statusTone, TONE_CLASSES, type Tone } from '@/lib/status'
import { cn } from '@/lib/utils'

function Badge({ label, tone, className }: { label: string; tone: Tone; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap',
        'before:size-1.5 before:rounded-full before:bg-current before:opacity-85',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {label}
    </span>
  )
}

/** A delivery or payment status, in its one app-wide colour. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return <Badge label={statusLabel(status)} tone={statusTone(status)} className={className} />
}

/** Active or inactive records (users, farmers, crops, warehouses). */
export function ActiveBadge({ isActive, className }: { isActive: boolean; className?: string }) {
  const { label, tone } = activeLabel(isActive)
  return <Badge label={label} tone={tone} className={className} />
}
