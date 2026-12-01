import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

import { ErrorState } from './States'

export interface Column<T> {
  key: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'left' | 'right'
  className?: string
}

interface DataTableProps<T> {
  /** Read by screen readers as the table's name. */
  label: string
  columns: Column<T>[]
  rows: T[] | undefined
  rowKey: (row: T) => string | number
  isLoading: boolean
  error: unknown
  onRetry?: () => void
  /** Shown when the request succeeded with no rows. */
  empty: ReactNode
}

const SKELETON_ROWS = 5

/** A compact, horizontally scrollable table with loading, error and empty states. */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  isLoading,
  error,
  onRetry,
  empty,
}: DataTableProps<T>) {
  const span = columns.length
  let body: ReactNode

  if (isLoading) {
    body = Array.from({ length: SKELETON_ROWS }, (_, index) => (
      <tr key={`skeleton-${index}`} className="border-b last:border-0">
        {columns.map((column) => (
          <td key={column.key} className="h-11 px-4">
            <Skeleton className="h-4 w-full max-w-36" />
          </td>
        ))}
      </tr>
    ))
  } else if (error) {
    body = (
      <tr>
        <td colSpan={span}>
          <ErrorState error={error} onRetry={onRetry} />
        </td>
      </tr>
    )
  } else if (!rows || rows.length === 0) {
    body = (
      <tr>
        <td colSpan={span}>{empty}</td>
      </tr>
    )
  } else {
    body = rows.map((row) => (
      <tr key={rowKey(row)} className="border-b last:border-0 hover:bg-background/60">
        {columns.map((column) => (
          <td
            key={column.key}
            className={cn(
              'h-11 px-4 whitespace-nowrap',
              column.align === 'right' && 'text-right tabular-nums',
              column.className,
            )}
          >
            {column.cell(row)}
          </td>
        ))}
      </tr>
    ))
  }

  return (
    // relative: absolutely positioned cells (the sr-only "Actions" header) stay
    // inside the scroll box instead of widening the whole page.
    <div className="relative overflow-x-auto">
      <table className="w-full border-collapse text-sm" aria-label={label} aria-busy={isLoading}>
        <thead>
          <tr className="border-b bg-secondary">
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'h-9 px-4 text-left text-xs font-medium whitespace-nowrap text-muted-foreground',
                  column.align === 'right' && 'text-right',
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    </div>
  )
}
