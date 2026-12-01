import { Ban, Eye, Pencil, Plus, Warehouse as WarehouseIcon } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { useWarehouses, type Warehouse } from '@/api/warehouses'
import { DataTable, type Column } from '@/components/DataTable'
import { FilterChips, FilterSelect, ListToolbar, SearchInput, type Chip } from '@/components/ListToolbar'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RowActions } from '@/components/RowActions'
import { EmptyState } from '@/components/States'
import { ActiveBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { useListParams } from '@/lib/useListParams'

import { DeactivateWarehouseDialog } from './DeactivateWarehouseDialog'

const FILTERS = ['is_active'] as const
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

export default function WarehouseListPage() {
  const list = useListParams(FILTERS)
  const warehouses = useWarehouses(list.query)
  const [toDeactivate, setToDeactivate] = useState<Warehouse | null>(null)

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Search: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.is_active) {
    chips.push({
      key: 'is_active',
      label: `Status: ${list.filters.is_active === 'true' ? 'Active' : 'Inactive'}`,
      onRemove: () => list.setFilter('is_active', ''),
    })
  }

  const columns: Column<Warehouse>[] = [
    {
      key: 'name',
      header: 'Warehouse',
      cell: (warehouse) => (
        <Link to={`/warehouses/${warehouse.id}`} className="font-medium text-primary hover:underline">
          {warehouse.name}
        </Link>
      ),
    },
    { key: 'location', header: 'Location', cell: (warehouse) => warehouse.location },
    { key: 'added', header: 'Added', cell: (warehouse) => formatDate(warehouse.created_at) },
    { key: 'status', header: 'Status', cell: (warehouse) => <ActiveBadge isActive={warehouse.is_active} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (warehouse) => (
        <RowActions
          label={`Actions for ${warehouse.name}`}
          actions={[
            { label: 'View details', icon: Eye, to: `/warehouses/${warehouse.id}` },
            { label: 'Edit', icon: Pencil, to: `/warehouses/${warehouse.id}/edit` },
            ...(warehouse.is_active
              ? [{ label: 'Deactivate', icon: Ban, destructive: true, onSelect: () => setToDeactivate(warehouse) }]
              : []),
          ]}
        />
      ),
    },
  ]

  const empty =
    chips.length > 0 ? (
      <EmptyState
        title="No warehouses match these filters"
        description="Try a different search or remove a filter."
        action={
          <Button variant="outline" size="sm" onClick={list.clearAll}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<WarehouseIcon aria-hidden="true" />}
        title="No warehouses yet"
        description="Add the warehouses accepted produce is stored in."
        action={
          <Button asChild size="sm">
            <Link to="/warehouses/new">Add warehouse</Link>
          </Button>
        }
      />
    )

  return (
    <>
      <PageHeader
        title="Warehouses"
        description="Where accepted produce is stored. Only active warehouses can receive new intakes."
        actions={
          <Button asChild>
            <Link to="/warehouses/new">
              <Plus aria-hidden="true" />
              Add warehouse
            </Link>
          </Button>
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput
            label="Search warehouses"
            placeholder="Name or location"
            value={list.search}
            onChange={list.setSearch}
          />
          <FilterSelect
            label="Status"
            value={list.filters.is_active}
            options={STATUS_OPTIONS}
            onChange={(value) => list.setFilter('is_active', value)}
          />
        </ListToolbar>
        <FilterChips chips={chips} onClearAll={list.clearAll} />
        <DataTable
          label="Warehouses"
          columns={columns}
          rows={warehouses.data?.results}
          rowKey={(warehouse) => warehouse.id}
          isLoading={warehouses.isPending}
          error={warehouses.error}
          onRetry={() => void warehouses.refetch()}
          empty={empty}
        />
        <Pagination
          page={list.page}
          count={warehouses.data?.count ?? 0}
          noun="warehouses"
          onPageChange={list.setPage}
        />
      </section>
      <DeactivateWarehouseDialog warehouse={toDeactivate} onClose={() => setToDeactivate(null)} />
    </>
  )
}
