import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import type { Delivery } from '@/api/deliveries'
import { Button } from '@/components/ui/button'

/** A strip of key facts about the delivery a workflow form is about. */
export function DeliverySummary({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 border-b px-5 py-4 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 truncate text-sm font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Shown instead of a workflow form when the delivery has moved on. */
export function StepNotAvailable({ delivery, message }: { delivery: Delivery; message: string }) {
  return (
    <div className="flex max-w-2xl items-start gap-3 rounded-xl border bg-card p-5 shadow-xs">
      <Info className="mt-0.5 size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="grid gap-3">
        <p className="text-sm">{message}</p>
        <Button asChild variant="outline" size="sm" className="w-fit">
          <Link to={`/deliveries/${delivery.delivery_reference}`}>Open {delivery.delivery_reference}</Link>
        </Button>
      </div>
    </div>
  )
}
