import { Inbox, RotateCw, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  title: string
  description?: ReactNode
  icon?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-muted-foreground">
      <span className="grid size-10 place-items-center rounded-full bg-secondary [&_svg]:size-4">
        {icon ?? <Inbox aria-hidden="true" />}
      </span>
      <p className="font-medium text-foreground">{title}</p>
      {description ? <p className="max-w-sm">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  )
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }
  return 'Something went wrong. Please try again.'
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-muted-foreground"
    >
      <span className="grid size-10 place-items-center rounded-full bg-danger-soft text-danger-ink [&_svg]:size-4">
        <TriangleAlert aria-hidden="true" />
      </span>
      <p className="font-medium text-foreground">Could not load this</p>
      <p className="max-w-sm">{errorMessage(error)}</p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          <RotateCw aria-hidden="true" />
          Try again
        </Button>
      ) : null}
    </div>
  )
}
