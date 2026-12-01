import { CircleCheck, Clock, Eye, Plus, Receipt } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { useFarmer } from '@/api/farmers'
import { usePayments, usePaymentTotals, type Payment } from '@/api/payments'
import { DataTable, type Column } from '@/components/DataTable'
import { FarmerPicker } from '@/components/FarmerPicker'
import { FilterChips, FilterSelect, ListToolbar, SearchInput, type Chip } from '@/components/ListToolbar'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RowActions } from '@/components/RowActions'
import { EmptyState } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatCount, formatDate, formatKg, formatNaira } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { useListParams } from '@/lib/useListParams'

import { MarkPaidDialog } from './MarkPaidDialog'

const FILTERS = ['status', 'farmer', 'payment_date_after', 'payment_date_before'] as const
const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PAID', label: 'Paid' },
]

interface TotalTileProps {
  label: string
  icon: ReactNode
  amount?: string
  count?: number
  failed: boolean
}

function TotalTile({ label, icon, amount, count, failed }: TotalTileProps) {
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card px-5 py-4 shadow-xs">
      <span className="grid size-10 place-items-center rounded-full bg-secondary [&_svg]:size-5">{icon}</span>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        {failed ? (
          <div className="text-sm text-muted-foreground">Could not load the total.</div>
        ) : amount === undefined || count === undefined ? (
          <Skeleton className="mt-1 h-6 w-32" />
        ) : (
          <>
            <div className="text-xl font-semibold tabular-nums">{formatNaira(amount)}</div>
            <div className="text-xs text-muted-foreground">
              {formatCount(count)} {count === 1 ? 'payment' : 'payments'}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function PaymentListPage() {
  const list = useListParams(FILTERS)
  const filterQuery = Object.fromEntries(Object.entries(list.query).filter(([key]) => key !== 'page'))
  const payments = usePayments(list.query)
  const totals = usePaymentTotals(filterQuery)
  const farmerId = Number(list.filters.farmer) || 0
  const farmer = useFarmer(farmerId, farmerId > 0)
  const [toMarkPaid, setToMarkPaid] = useState<Payment | null>(null)

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Reference: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.status) {
    chips.push({
      key: 'status',
      label: `Status: ${statusLabel(list.filters.status)}`,
      onRemove: () => list.setFilter('status', ''),
    })
  }
  if (list.filters.farmer) {
    chips.push({
      key: 'farmer',
      label: `Farmer: ${farmer.data?.full_name ?? list.filters.farmer}`,
      onRemove: () => list.setFilter('farmer', ''),
    })
  }
  if (list.filters.payment_date_after) {
    chips.push({
      key: 'payment_date_after',
      label: `Paid from ${formatDate(list.filters.payment_date_after)}`,
      onRemove: () => list.setFilter('payment_date_after', ''),
    })
  }
  if (list.filters.payment_date_before) {
    chips.push({
      key: 'payment_date_before',
      label: `Paid to ${formatDate(list.filters.payment_date_before)}`,
      onRemove: () => list.setFilter('payment_date_before', ''),
    })
  }

  const columns: Column<Payment>[] = [
    {
      key: 'reference',
      header: 'Reference',
      cell: (payment) => (
        <Link to={`/payments/${payment.payment_reference}`} className="font-medium text-primary hover:underline">
          {payment.payment_reference}
        </Link>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmer',
      cell: (payment) => (
        <span className="flex flex-col">
          <span>{payment.farmer.full_name}</span>
          <span className="text-xs text-muted-foreground">{payment.farmer.farmer_code}</span>
        </span>
      ),
    },
    {
      key: 'delivery',
      header: 'Delivery',
      cell: (payment) => (
        <Link to={`/deliveries/${payment.delivery_reference}`} className="text-primary hover:underline">
          {payment.delivery_reference}
        </Link>
      ),
    },
    { key: 'quantity', header: 'Accepted', align: 'right', cell: (payment) => formatKg(payment.accepted_quantity) },
    { key: 'price', header: 'Price per kg', align: 'right', cell: (payment) => formatNaira(payment.price_per_unit) },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      cell: (payment) => <span className="font-medium">{formatNaira(payment.total_amount)}</span>,
    },
    { key: 'status', header: 'Status', cell: (payment) => <StatusBadge status={payment.status} /> },
    { key: 'paid', header: 'Payment date', cell: (payment) => formatDate(payment.payment_date) },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (payment) => (
        <RowActions
          label={`Actions for ${payment.payment_reference}`}
          actions={[
            { label: 'View details', icon: Eye, to: `/payments/${payment.payment_reference}` },
            ...(payment.status === 'PENDING'
              ? [{ label: 'Mark as paid', icon: CircleCheck, onSelect: () => setToMarkPaid(payment) }]
              : []),
          ]}
        />
      ),
    },
  ]

  const empty =
    chips.length > 0 ? (
      <EmptyState
        title="No payments match these filters"
        description="Try a different reference or remove a filter."
        action={
          <Button variant="outline" size="sm" onClick={list.clearAll}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<Receipt aria-hidden="true" />}
        title="No payment records yet"
        description="Create a payment record for an accepted or stored delivery."
        action={
          <Button asChild size="sm">
            <Link to="/payments/new">Create payment</Link>
          </Button>
        }
      />
    )

  return (
    <>
      <PageHeader
        title="Farmer Payments"
        description="What farmers are owed for accepted produce. WeighIn records payments; it does not move money."
        actions={
          <Button asChild>
            <Link to="/payments/new">
              <Plus aria-hidden="true" />
              Create payment
            </Link>
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2" aria-live="polite">
        <TotalTile
          label="Outstanding (pending)"
          amount={totals.data?.pending_amount}
          count={totals.data?.pending_count}
          failed={totals.isError}
          icon={<Clock className="text-warning-ink" aria-hidden="true" />}
        />
        <TotalTile
          label="Completed (paid)"
          amount={totals.data?.paid_amount}
          count={totals.data?.paid_count}
          failed={totals.isError}
          icon={<CircleCheck className="text-success-ink" aria-hidden="true" />}
        />
      </div>
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput
            label="Search payments by reference"
            placeholder="Payment or delivery reference"
            value={list.search}
            onChange={list.setSearch}
          />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
          />
          {list.filters.farmer ? null : (
            <div className="w-full sm:w-60">
              <FarmerPicker
                aria-label="Filter by farmer"
                placeholder="Farmer"
                value={null}
                onChange={(picked) => list.setFilter('farmer', picked ? String(picked.id) : '')}
              />
            </div>
          )}
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="Paid from"
              className="w-38"
              value={list.filters.payment_date_after}
              onChange={(event) => list.setFilter('payment_date_after', event.target.value)}
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="Paid to"
              className="w-38"
              value={list.filters.payment_date_before}
              onChange={(event) => list.setFilter('payment_date_before', event.target.value)}
            />
          </div>
        </ListToolbar>
        <FilterChips chips={chips} onClearAll={list.clearAll} />
        <DataTable
          label="Farmer payments"
          columns={columns}
          rows={payments.data?.results}
          rowKey={(payment) => payment.id}
          isLoading={payments.isPending}
          error={payments.error}
          onRetry={() => void payments.refetch()}
          empty={empty}
        />
        <Pagination page={list.page} count={payments.data?.count ?? 0} noun="payments" onPageChange={list.setPage} />
      </section>
      <MarkPaidDialog payment={toMarkPaid} onClose={() => setToMarkPaid(null)} />
    </>
  )
}
