import type { ReactElement } from 'react'
import { ResponsiveContainer } from 'recharts'

import { cn } from '@/lib/utils'

// A trimmed take on shadcn/ui's chart: a sized container and a themed tooltip.
// Colours are passed to Recharts as CSS variables (var(--chart-1) and so on).

export function ChartContainer({ className, children }: { className?: string; children: ReactElement }) {
  return (
    <div className={cn('h-64 w-full text-xs', className)} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  )
}

interface ChartTooltipContentProps<T> {
  active?: boolean
  payload?: readonly { payload?: T }[]
  title: (row: T) => string
  /** The tooltip lines for the hovered row, e.g. [["Deliveries", "4"], ["Net weight", "4,500.00 kg"]]. */
  lines: (row: T) => [string, string][]
}

/** Tooltip body for a Recharts `<Tooltip content={...} />`. */
export function ChartTooltipContent<T>({ active, payload, title, lines }: ChartTooltipContentProps<T>) {
  const row = payload?.[0]?.payload
  if (!active || row === undefined) {
    return null
  }
  return (
    <div className="grid min-w-36 gap-1 rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <div className="font-medium text-foreground">{title(row)}</div>
      {lines(row).map(([name, value]) => (
        <div key={name} className="flex justify-between gap-4">
          <span className="text-muted-foreground">{name}</span>
          <span className="font-medium tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  )
}
