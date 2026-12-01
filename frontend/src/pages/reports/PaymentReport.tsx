import { CircleCheck, Clock, Receipt } from 'lucide-react'
import { Link } from 'react-router'

import { useFarmer } from '@/api/farmers'
import type { Payment } from '@/api/payments'
import { usePaymentReport } from '@/api/reports'
import { DataTable, type Column } from '@/components/DataTable'
import { FarmerPicker } from '@/components/FarmerPicker'
import { FilterChips, FilterSelect, ListToolbar, SearchInput, type Chip } from '@/components/ListToolbar'
import { Pagination } from '@/components/Pagination'
import { StatCard } from '@/components/StatCard'
import { EmptyState } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Input } from '@/components/ui/input'
import { formatCount, formatDate, formatKg, formatNaira } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { useListParams } from '@/lib/useListParams'

const FILTERS = ['status', 'farmer', 'payment_date_after', 'payment_date_before'] as const
const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PAID', label: 'Paid' },
]

const COLUMNS: Column<Payment>[] = [
  {
    key: 'reference',
    header: 'Reference',
    cell: (p) => (
      <Link to={`/payments/${p.payment_reference}`} className="font-medium text-primary hover:underline">
        {p.payment_reference}
      </Link>
    ),
  },
  { key: 'farmer', header: 'Farmer', cell: (p) => p.farmer.full_name },
  {
    key: 'delivery',
    header: 'Delivery',
    cell: (p) => (
      <Link to={`/deliveries/${p.delivery_reference}`} className="text-primary hover:underline">
        {p.delivery_reference}
      </Link>
    ),
  },
  { key: 'quantity', header: 'Accepted', align: 'right', cell: (p) => formatKg(p.accepted_quantity) },
  { key: 'price', header: 'Price per kg', align: 'right', cell: (p) => formatNaira(p.price_per_unit) },
  { key: 'total', header: 'Total', align: 'right', cell: (p) => <span className="font-medium">{formatNaira(p.total_amount)}</span> },
  { key: 'status', header: 'Status', cell: (p) => <StatusBadge status={p.status} /> },
  { key: 'paid', header: 'Payment date', cell: (p) => formatDate(p.payment_date) },
]

const plural = (count: number) => `${formatCount(count)} ${count === 1 ? 'payment' : 'payments'}`

export function PaymentReport() {
  const list = useListParams(FILTERS)
  const report = usePaymentReport(list.query)
  const farmerId = Number(list.filters.farmer) || 0
  const farmer = useFarmer(farmerId, farmerId > 0)
  const summary = report.data?.summary

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Reference: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.status) {
    chips.push({ key: 'status', label: `Status: ${statusLabel(list.filters.status)}`, onRemove: () => list.setFilter('status', '') })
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

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label="Outstanding (pending)"
          icon={<Clock />}
          tone="warning"
          value={summary && formatNaira(summary.pending_amount)}
          context={summary && plural(summary.pending_count)}
        />
        <StatCard
          label="Completed (paid)"
          icon={<CircleCheck />}
          value={summary && formatNaira(summary.paid_amount)}
          context={summary && plural(summary.paid_count)}
        />
      </div>
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput label="Search payments by reference" placeholder="Payment or delivery reference" value={list.search} onChange={list.setSearch} />
          <FilterSelect label="Status" value={list.filters.status} options={STATUS_OPTIONS} onChange={(value) => list.setFilter('status', value)} />
          {list.filters.farmer ? null : (
            <div className="w-full sm:w-56">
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
          label="Payment report"
          columns={COLUMNS}
          rows={report.data?.results}
          rowKey={(p) => p.id}
          isLoading={report.isPending}
          error={report.error}
          onRetry={() => void report.refetch()}
          empty={
            <EmptyState
              icon={<Receipt aria-hidden="true" />}
              title={chips.length > 0 ? 'No payments match these filters' : 'No payment records yet'}
              description={chips.length > 0 ? 'Try a different reference or remove a filter.' : 'Payments appear here once they are created.'}
            />
          }
        />
        <Pagination page={list.page} count={report.data?.count ?? 0} noun="payments" onPageChange={list.setPage} />
      </section>
    </>
  )
}
