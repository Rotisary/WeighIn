import { SearchX } from 'lucide-react'

import { ApiError } from '@/api/client'
import { Skeleton } from '@/components/ui/skeleton'

import { ErrorState } from './States'

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404
}

/** Placeholder blocks while a detail page loads. */
export function DetailSkeleton() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-4 w-96 max-w-full" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-48" />
        <Skeleton className="h-48" />
      </div>
    </div>
  )
}

/** A record that failed to load: "not found" for 404, otherwise an error with retry. */
export function DetailError({
  error,
  noun,
  onRetry,
}: {
  error: unknown
  noun: string
  onRetry: () => void
}) {
  if (isNotFound(error)) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border bg-card px-5 py-12 text-center text-sm text-muted-foreground shadow-xs">
        <span className="grid size-10 place-items-center rounded-full bg-secondary">
          <SearchX className="size-4" aria-hidden="true" />
        </span>
        <p className="font-medium text-foreground">{`This ${noun} was not found`}</p>
        <p>It may not exist, or your role cannot see it.</p>
      </div>
    )
  }
  return (
    <div className="rounded-xl border bg-card shadow-xs">
      <ErrorState error={error} onRetry={onRetry} />
    </div>
  )
}
