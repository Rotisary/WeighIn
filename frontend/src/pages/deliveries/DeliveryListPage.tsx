import { ClipboardCheck, Eye, PackagePlus, Plus, Scale, Truck, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { useCrops } from '@/api/crops'
import { DELIVERY_STATUSES, useDeliveries, type Delivery } from '@/api/deliveries'
import { useFarmer } from '@/api/farmers'
import { useAuth } from '@/auth/useAuth'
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
import { deliveryActions } from '@/lib/deliveryActions'
import { formatDate, formatKg } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { useListParams } from '@/lib/useListParams'

import { ReturnDeliveryDialog } from '../workflow/ReturnDeliveryDialog'

const FILTERS = ['status', 'crop', 'farmer', 'delivery_date_after', 'delivery_date_before'] as const

const STATUS_OPTIONS = DELIVERY_STATUSES.filter((status) => status !== 'WEIGHED').map((status) => ({
  value: status,
  label: statusLabel(status),
}))

const DESCRIPTIONS = {
  ADMIN: 'Every delivery, newest first. Search by delivery reference.',
  RECEIVING_OFFICER: 'Deliveries you registered, plus accepted deliveries ready for warehouse intake.',
  QUALITY_INSPECTOR: 'Deliveries awaiting inspection and the deliveries you assessed.',
} as const

export default function DeliveryListPage() {
  const { user } = useAuth()
  const role = user?.role ?? 'QUALITY_INSPECTOR'
  const canLookUp = role === 'ADMIN' || role === 'RECEIVING_OFFICER'
  const list = useListParams(FILTERS)
  const deliveries = useDeliveries(list.query)
  const [toReturn, setToReturn] = useState<Delivery | null>(null)
  const crops = useCrops({ page_size: 100 }, canLookUp)
  const farmerId = Number(list.filters.farmer) || 0
  const farmer = useFarmer(farmerId, canLookUp && farmerId > 0)
  const cropOptions = canLookUp
    ? (crops.data?.results ?? []).map((crop) => ({ value: String(crop.id), label: crop.name }))
    : []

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
  if (list.filters.crop) {
    const name = cropOptions.find((option) => option.value === list.filters.crop)?.label ?? list.filters.crop
    chips.push({ key: 'crop', label: `Crop: ${name}`, onRemove: () => list.setFilter('crop', '') })
  }
  if (list.filters.farmer) {
    chips.push({
      key: 'farmer',
      label: `Farmer: ${farmer.data?.full_name ?? list.filters.farmer}`,
      onRemove: () => list.setFilter('farmer', ''),
    })
  }
  if (list.filters.delivery_date_after) {
    chips.push({
      key: 'after',
      label: `From ${formatDate(list.filters.delivery_date_after)}`,
      onRemove: () => list.setFilter('delivery_date_after', ''),
    })
  }
  if (list.filters.delivery_date_before) {
    chips.push({
      key: 'before',
      label: `To ${formatDate(list.filters.delivery_date_before)}`,
      onRemove: () => list.setFilter('delivery_date_before', ''),
    })
  }

  const columns: Column<Delivery>[] = [
    {
      key: 'reference',
      header: 'Reference',
      cell: (delivery) => (
        <Link
          to={`/deliveries/${delivery.delivery_reference}`}
          className="font-medium text-primary hover:underline"
        >
          {delivery.delivery_reference}
        </Link>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmer',
      cell: (delivery) => (
        <div className="flex flex-col leading-tight">
          <span>{delivery.farmer.full_name}</span>
          <span className="text-xs text-muted-foreground">{delivery.farmer.farmer_code}</span>
        </div>
      ),
    },
    { key: 'crop', header: 'Crop', cell: (delivery) => delivery.crop.name },
    { key: 'estimated', header: 'Est. quantity', align: 'right', cell: (delivery) => formatKg(delivery.estimated_quantity) },
    {
      key: 'net',
      header: 'Net weight',
      align: 'right',
      cell: (delivery) =>
        delivery.net_weight ? formatKg(delivery.net_weight) : <span className="text-faint">-</span>,
    },
    { key: 'date', header: 'Delivery date', cell: (delivery) => formatDate(delivery.delivery_date) },
    {
      key: 'received',
      header: 'Received by',
      cell: (delivery) => (
        <span className="flex items-center gap-1.5">
          {delivery.received_by.full_name}
          {delivery.received_by.id === user?.id ? (
            <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-foreground">You</span>
          ) : null}
        </span>
      ),
    },
    { key: 'status', header: 'Status', cell: (delivery) => <StatusBadge status={delivery.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (delivery) => {
        const allowed = deliveryActions(delivery, user)
        const reference = delivery.delivery_reference
        return (
          <RowActions
            label={`Actions for ${reference}`}
            actions={[
              { label: 'View details', icon: Eye, to: `/deliveries/${reference}` },
              ...(allowed.includes('weigh')
                ? [{ label: 'Record weighing', icon: Scale, to: `/deliveries/${reference}/weighing` }]
                : []),
              ...(allowed.includes('assess')
                ? [{ label: 'Assess quality', icon: ClipboardCheck, to: `/deliveries/${reference}/assess` }]
                : []),
              ...(allowed.includes('intake')
                ? [{ label: 'Record warehouse intake', icon: PackagePlus, to: `/deliveries/${reference}/intake` }]
                : []),
              ...(allowed.includes('return')
                ? [{ label: 'Return to farmer', icon: Undo2, onSelect: () => setToReturn(delivery) }]
                : []),
            ]}
          />
        )
      },
    },
  ]

  const empty =
    chips.length > 0 ? (
      <EmptyState
        title="No deliveries match these filters"
        description="Try a different reference or remove a filter."
        action={
          <Button variant="outline" size="sm" onClick={list.clearAll}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<Truck aria-hidden="true" />}
        title="No deliveries yet"
        description={
          role === 'RECEIVING_OFFICER'
            ? 'Register a delivery when a farmer arrives with produce.'
            : 'Deliveries appear here once receiving officers register them.'
        }
        action={
          role === 'RECEIVING_OFFICER' ? (
            <Button asChild size="sm">
              <Link to="/deliveries/new">Register delivery</Link>
            </Button>
          ) : null
        }
      />
    )

  return (
    <>
      <PageHeader
        title="Deliveries"
        description={DESCRIPTIONS[role]}
        actions={
          role === 'RECEIVING_OFFICER' ? (
            <Button asChild>
              <Link to="/deliveries/new">
                <Plus aria-hidden="true" />
                Register delivery
              </Link>
            </Button>
          ) : null
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput
            label="Search deliveries by reference"
            placeholder="Reference, e.g. DEL-2026-00001"
            value={list.search}
            onChange={list.setSearch}
          />
          <FilterSelect
            label="Status"
            value={list.filters.status}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('status', value)}
            className="w-44"
          />
          {canLookUp ? (
            <>
              <FilterSelect
                label="Crop"
                value={list.filters.crop}
                options={cropOptions}
                onChange={(value) => list.setFilter('crop', value)}
                className="w-36"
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
            </>
          ) : null}
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="Delivered from"
              className="w-38"
              value={list.filters.delivery_date_after}
              onChange={(event) => list.setFilter('delivery_date_after', event.target.value)}
            />
            <span className="text-sm text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="Delivered to"
              className="w-38"
              value={list.filters.delivery_date_before}
              onChange={(event) => list.setFilter('delivery_date_before', event.target.value)}
            />
          </div>
        </ListToolbar>
        <FilterChips chips={chips} onClearAll={list.clearAll} />
        <DataTable
          label="Deliveries"
          columns={columns}
          rows={deliveries.data?.results}
          rowKey={(delivery) => delivery.id}
          isLoading={deliveries.isPending}
          error={deliveries.error}
          onRetry={() => void deliveries.refetch()}
          empty={empty}
        />
        <Pagination
          page={list.page}
          count={deliveries.data?.count ?? 0}
          noun="deliveries"
          onPageChange={list.setPage}
        />
      </section>
      <ReturnDeliveryDialog delivery={toReturn} onClose={() => setToReturn(null)} />
    </>
  )
}
