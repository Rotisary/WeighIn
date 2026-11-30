import { ChevronLeft, ChevronRight } from 'lucide-react'

import { PAGE_SIZE } from '@/api/types'
import { Button } from '@/components/ui/button'
import { formatCount } from '@/lib/format'

export function pageSummary(page: number, count: number, pageSize = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(count / pageSize))
  const first = count === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, count)
  return { pages, first, last }
}

interface PaginationProps {
  page: number
  count: number
  /** Plural noun for the rows, for example "farmers". */
  noun: string
  onPageChange: (page: number) => void
  pageSize?: number
}

export function Pagination({ page, count, noun, onPageChange, pageSize = PAGE_SIZE }: PaginationProps) {
  if (count === 0) {
    return null
  }
  const { pages, first, last } = pageSummary(page, count, pageSize)

  return (
    <nav
      aria-label={`${noun} pages`}
      className="flex flex-wrap items-center gap-3 border-t px-4 py-3 text-sm text-muted-foreground"
    >
      <span>
        Showing{' '}
        <span className="font-medium text-foreground tabular-nums">
          {formatCount(first)}-{formatCount(last)}
        </span>{' '}
        of {formatCount(count)} {noun}
      </span>
      <div className="ml-auto flex items-center gap-2">
        <span className="tabular-nums">
          Page {page} of {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <ChevronLeft aria-hidden="true" />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= pages}
        >
          Next
          <ChevronRight aria-hidden="true" />
        </Button>
      </div>
    </nav>
  )
}
