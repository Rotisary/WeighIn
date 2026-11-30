import { Scale } from 'lucide-react'

import { cn } from '@/lib/utils'

/** The WeighIn mark: a scale on a forest-green square. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground',
        className,
      )}
    >
      <Scale className="size-4" aria-hidden="true" />
    </span>
  )
}
