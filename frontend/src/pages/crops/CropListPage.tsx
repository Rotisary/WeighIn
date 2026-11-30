import { Ban, Eye, Pencil, Plus, Sprout } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { UNIT_LABELS, useCrops, type Crop } from '@/api/crops'
import { useAuth } from '@/auth/useAuth'
import { DataTable, type Column } from '@/components/DataTable'
import { FilterChips, FilterSelect, FilterText, ListToolbar, SearchInput, type Chip } from '@/components/ListToolbar'
import { PageHeader } from '@/components/PageHeader'
import { Pagination } from '@/components/Pagination'
import { RowActions } from '@/components/RowActions'
import { EmptyState } from '@/components/States'
import { ActiveBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import { useListParams } from '@/lib/useListParams'

import { DeactivateCropDialog } from './DeactivateCropDialog'

const FILTERS = ['category', 'is_active'] as const
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

export default function CropListPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const list = useListParams(FILTERS)
  const crops = useCrops(list.query)
  const [toDeactivate, setToDeactivate] = useState<Crop | null>(null)

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Search: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.category) {
    chips.push({
      key: 'category',
      label: `Category: ${list.filters.category}`,
      onRemove: () => list.setFilter('category', ''),
    })
  }
  if (list.filters.is_active) {
    chips.push({
      key: 'is_active',
      label: `Status: ${list.filters.is_active === 'true' ? 'Active' : 'Inactive'}`,
      onRemove: () => list.setFilter('is_active', ''),
    })
  }

  const columns: Column<Crop>[] = [
    {
      key: 'name',
      header: 'Crop',
      cell: (crop) => (
        <Link to={`/crops/${crop.id}`} className="font-medium text-primary hover:underline">
          {crop.name}
        </Link>
      ),
    },
    { key: 'category', header: 'Category', cell: (crop) => crop.category },
    { key: 'unit', header: 'Default unit', cell: (crop) => UNIT_LABELS[crop.default_unit ?? 'KG'] ?? crop.default_unit },
    { key: 'added', header: 'Added', cell: (crop) => formatDate(crop.created_at) },
    { key: 'status', header: 'Status', cell: (crop) => <ActiveBadge isActive={crop.is_active} /> },
  ]
  if (isAdmin) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (crop) => (
        <RowActions
          label={`Actions for ${crop.name}`}
          actions={[
            { label: 'View details', icon: Eye, to: `/crops/${crop.id}` },
            { label: 'Edit', icon: Pencil, to: `/crops/${crop.id}/edit` },
            ...(crop.is_active
              ? [{ label: 'Deactivate', icon: Ban, destructive: true, onSelect: () => setToDeactivate(crop) }]
              : []),
          ]}
        />
      ),
    })
  }

  const empty =
    chips.length > 0 ? (
      <EmptyState
        title="No crops match these filters"
        description="Try a different search or remove a filter."
        action={
          <Button variant="outline" size="sm" onClick={list.clearAll}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<Sprout aria-hidden="true" />}
        title="No crop types yet"
        description={isAdmin ? 'Add the crops farmers deliver.' : 'An administrator adds crop types.'}
        action={
          isAdmin ? (
            <Button asChild size="sm">
              <Link to="/crops/new">Add crop type</Link>
            </Button>
          ) : null
        }
      />
    )

  return (
    <>
      <PageHeader
        title="Crop Types"
        description={
          isAdmin
            ? 'The crops WeighIn accepts. Only active crops can be used for new deliveries.'
            : 'Active crops you can register deliveries for.'
        }
        actions={
          isAdmin ? (
            <Button asChild>
              <Link to="/crops/new">
                <Plus aria-hidden="true" />
                Add crop type
              </Link>
            </Button>
          ) : null
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput label="Search crops" placeholder="Crop name" value={list.search} onChange={list.setSearch} />
          <FilterText
            label="Category"
            value={list.filters.category}
            onChange={(value) => list.setFilter('category', value)}
          />
          {isAdmin ? (
            <FilterSelect
              label="Status"
              value={list.filters.is_active}
              options={STATUS_OPTIONS}
              onChange={(value) => list.setFilter('is_active', value)}
            />
          ) : null}
        </ListToolbar>
        <FilterChips chips={chips} onClearAll={list.clearAll} />
        <DataTable
          label="Crop types"
          columns={columns}
          rows={crops.data?.results}
          rowKey={(crop) => crop.id}
          isLoading={crops.isPending}
          error={crops.error}
          onRetry={() => void crops.refetch()}
          empty={empty}
        />
        <Pagination page={list.page} count={crops.data?.count ?? 0} noun="crops" onPageChange={list.setPage} />
      </section>
      <DeactivateCropDialog crop={toDeactivate} onClose={() => setToDeactivate(null)} />
    </>
  )
}
