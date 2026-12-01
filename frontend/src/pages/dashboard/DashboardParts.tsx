import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowRight, Truck, Zap, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

import type { Delivery } from '@/api/deliveries'
import type { Paginated } from '@/api/types'
import { DataTable, type Column } from '@/components/DataTable'
import { DetailCard } from '@/components/DetailCard'
import { EmptyState } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate, formatKg } from '@/lib/format'

const RECENT_COLUMNS: Column<Delivery>[] = [
  {
    key: 'reference',
    header: 'Reference',
    cell: (d) => (
      <Link to={`/deliveries/${d.delivery_reference}`} className="font-medium text-primary hover:underline">
        {d.delivery_reference}
      </Link>
    ),
  },
  { key: 'farmer', header: 'Farmer', cell: (d) => d.farmer.full_name },
  { key: 'crop', header: 'Crop', cell: (d) => d.crop.name },
  {
    key: 'net',
    header: 'Net weight',
    align: 'right',
    cell: (d) => (d.net_weight ? formatKg(d.net_weight) : <span className="text-faint">-</span>),
  },
  { key: 'date', header: 'Date', cell: (d) => formatDate(d.delivery_date) },
  { key: 'status', header: 'Status', cell: (d) => <StatusBadge status={d.status} /> },
]

/** A short table of deliveries with a link to the full list. */
export function RecentDeliveries({
  query,
  title = 'Recent deliveries',
  viewAll = '/deliveries',
  extraColumn,
  empty = 'Deliveries appear here once they are registered.',
}: {
  query: UseQueryResult<Paginated<Delivery>>
  title?: string
  viewAll?: string
  extraColumn?: Column<Delivery>
  empty?: string
}) {
  return (
    <DetailCard
      title={title}
      icon={<Truck />}
      actions={
        <Button asChild variant="ghost" size="sm">
          <Link to={viewAll}>
            View all
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      }
    >
      <DataTable
        label={title}
        columns={extraColumn ? [...RECENT_COLUMNS, extraColumn] : RECENT_COLUMNS}
        rows={query.data?.results.slice(0, 5)}
        rowKey={(d) => d.id}
        isLoading={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        empty={<EmptyState title="Nothing here yet" description={empty} />}
      />
    </DetailCard>
  )
}

export interface Shortcut {
  label: string
  icon: LucideIcon
  to: string
}

/** Quick links to the role's most common tasks. */
export function Shortcuts({ items, note }: { items: Shortcut[]; note?: ReactNode }) {
  return (
    <DetailCard title="Shortcuts" icon={<Zap />}>
      <nav aria-label="Shortcuts" className="grid gap-2 p-4 sm:grid-cols-2">
        {items.map(({ label, icon: Icon, to }) => (
          <Link
            key={label}
            to={to}
            className="flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
          >
            <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-foreground">
              <Icon className="size-4" aria-hidden="true" />
            </span>
            {label}
          </Link>
        ))}
      </nav>
      {note ? <p className="px-5 pb-4 text-xs text-muted-foreground">{note}</p> : null}
    </DetailCard>
  )
}
