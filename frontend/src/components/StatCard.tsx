import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  icon: ReactNode
  /** The figure, already formatted; undefined while loading. */
  value: ReactNode | undefined
  /** One line of context under the figure (no trend percentages: the API has none). */
  context?: ReactNode
  tone?: 'default' | 'warning'
}

/** A statistic card: icon and label, a large figure, one line of context. */
export function StatCard({ label, icon, value, context, tone = 'default' }: StatCardProps) {
  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card px-5 py-4 shadow-xs" aria-label={label}>
      <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
        <span
          className={cn(
            'grid size-8 place-items-center rounded-md [&_svg]:size-4',
            tone === 'warning' ? 'bg-warning-soft text-warning-ink' : 'bg-accent text-accent-foreground',
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
        {label}
      </div>
      {value === undefined ? (
        <>
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-40" />
        </>
      ) : (
        <>
          <div className="text-2xl font-semibold tracking-tight tabular-nums">{value}</div>
          {context ? <div className="text-xs text-muted-foreground">{context}</div> : null}
        </>
      )}
    </section>
  )
}
