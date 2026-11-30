import type { UseQueryResult } from '@tanstack/react-query'
import { Check, Lock } from 'lucide-react'
import type { ReactNode } from 'react'

import { ErrorState } from '@/components/States'
import { Skeleton } from '@/components/ui/skeleton'
import type { Stage } from '@/lib/deliveryStages'
import { formatDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const time = new Intl.DateTimeFormat('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false })

export function formatDateTime(value: string): string {
  return `${formatDate(value)}, ${time.format(new Date(value))}`
}

/** The four processing stages as a horizontal stepper (stacks on small screens). */
export function ProcessingTimeline({ stages }: { stages: Stage[] }) {
  return (
    <ol className="grid gap-4 rounded-xl border bg-card px-5 py-5 shadow-xs sm:grid-cols-4 sm:gap-0 sm:px-6">
      {stages.map((stage, index) => (
        <li key={stage.key} className="relative flex gap-3 sm:flex-col sm:gap-1.5 sm:pr-4">
          {index < stages.length - 1 ? (
            <span
              aria-hidden="true"
              className={cn(
                'absolute top-3.5 right-2 left-9 hidden h-0.5 sm:block',
                stage.state === 'done' ? 'bg-success' : 'bg-border',
              )}
            />
          ) : null}
          <span
            className={cn(
              'relative z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 bg-card text-faint',
              stage.state === 'done' && 'border-success bg-success text-white',
              stage.state === 'current' && 'border-primary text-primary ring-4 ring-accent',
              stage.state === 'pending' && 'border-input',
            )}
          >
            {stage.state === 'done' ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <div
              className={cn(
                'text-sm font-semibold sm:mt-1',
                stage.state !== 'done' && 'font-medium text-muted-foreground',
              )}
            >
              {stage.label}
              <span className="sr-only">
                {stage.state === 'done' ? ' (completed)' : stage.state === 'current' ? ' (next)' : ' (pending)'}
              </span>
            </div>
            <div className="text-xs leading-relaxed text-muted-foreground">
              {stage.change ? (
                <>
                  {formatDateTime(stage.change.changed_at)}
                  <br />
                  {stage.change.changed_by.full_name}
                </>
              ) : stage.state === 'current' ? (
                'Next step'
              ) : (
                'Not yet'
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Three key numbers in a bordered strip; one may be highlighted. */
export function Measures({ items }: { items: { label: string; value: string; highlight?: boolean }[] }) {
  return (
    <div className="mx-5 mt-4 grid divide-y overflow-hidden rounded-md border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      {items.map((item) => (
        <div key={item.label} className={cn('px-4 py-3', item.highlight && 'bg-accent')}>
          <div className="text-xs text-muted-foreground">{item.label}</div>
          <div className={cn('mt-0.5 text-lg font-semibold tabular-nums', item.highlight && 'text-primary')}>
            {item.value}
          </div>
        </div>
      ))}
    </div>
  )
}

export function LockNote({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Lock className="size-3.5" aria-hidden="true" />
      {children}
    </span>
  )
}

/** Renders a delivery sub-record: loading, error, "not yet" (null), or the record. */
export function PartBody<T>({
  query,
  empty,
  children,
}: {
  query: UseQueryResult<T | null>
  empty: ReactNode
  children: (data: T) => ReactNode
}) {
  if (query.isPending) {
    return <Skeleton className="m-5 h-24" />
  }
  if (query.error) {
    return <ErrorState error={query.error} onRetry={() => void query.refetch()} />
  }
  if (query.data === null || query.data === undefined) {
    return <>{empty}</>
  }
  return <>{children(query.data)}</>
}
