import { Ban, Eye, Pencil, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { GENDER_LABELS, useFarmers, type Farmer } from '@/api/farmers'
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

import { DeactivateFarmerDialog } from './DeactivateFarmerDialog'

const FILTERS = ['state', 'lga', 'gender', 'is_active'] as const
const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
]
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

export default function FarmerListPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const list = useListParams(FILTERS)
  const farmers = useFarmers(list.query)
  const [toDeactivate, setToDeactivate] = useState<Farmer | null>(null)

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Search: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.state) {
    chips.push({ key: 'state', label: `State: ${list.filters.state}`, onRemove: () => list.setFilter('state', '') })
  }
  if (list.filters.lga) {
    chips.push({ key: 'lga', label: `LGA: ${list.filters.lga}`, onRemove: () => list.setFilter('lga', '') })
  }
  if (list.filters.gender) {
    chips.push({
      key: 'gender',
      label: `Gender: ${GENDER_LABELS[list.filters.gender as keyof typeof GENDER_LABELS] ?? list.filters.gender}`,
      onRemove: () => list.setFilter('gender', ''),
    })
  }
  if (list.filters.is_active) {
    chips.push({
      key: 'is_active',
      label: `Status: ${list.filters.is_active === 'true' ? 'Active' : 'Inactive'}`,
      onRemove: () => list.setFilter('is_active', ''),
    })
  }

  const columns: Column<Farmer>[] = [
    {
      key: 'farmer',
      header: 'Farmer',
      cell: (farmer) => (
        <div className="flex flex-col leading-tight">
          <Link to={`/farmers/${farmer.id}`} className="font-medium text-primary hover:underline">
            {farmer.full_name}
          </Link>
          <span className="text-xs text-muted-foreground">{farmer.farmer_code}</span>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', cell: (farmer) => farmer.phone_number },
    { key: 'gender', header: 'Gender', cell: (farmer) => GENDER_LABELS[farmer.gender] },
    { key: 'place', header: 'State / LGA', cell: (farmer) => `${farmer.state} / ${farmer.lga}` },
    { key: 'registered', header: 'Registered', cell: (farmer) => formatDate(farmer.created_at) },
    { key: 'status', header: 'Status', cell: (farmer) => <ActiveBadge isActive={farmer.is_active} /> },
  ]
  if (isAdmin) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (farmer) => (
        <RowActions
          label={`Actions for ${farmer.full_name}`}
          actions={[
            { label: 'View details', icon: Eye, to: `/farmers/${farmer.id}` },
            { label: 'Edit', icon: Pencil, to: `/farmers/${farmer.id}/edit` },
            ...(farmer.is_active
              ? [{ label: 'Deactivate', icon: Ban, destructive: true, onSelect: () => setToDeactivate(farmer) }]
              : []),
          ]}
        />
      ),
    })
  }

  const hasFilters = chips.length > 0
  const empty = hasFilters ? (
    <EmptyState
      title="No farmers match these filters"
      description="Try a different search or remove a filter."
      action={
        <Button variant="outline" size="sm" onClick={list.clearAll}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={<Users aria-hidden="true" />}
      title="No farmers yet"
      description={isAdmin ? 'Register the first farmer to start recording deliveries.' : 'An administrator registers farmers.'}
      action={
        isAdmin ? (
          <Button asChild size="sm">
            <Link to="/farmers/new">Register farmer</Link>
          </Button>
        ) : null
      }
    />
  )

  return (
    <>
      <PageHeader
        title="Farmers"
        description={
          isAdmin
            ? 'The farmers who deliver produce. Search by name, phone number or farmer code.'
            : 'Active farmers you can register deliveries for.'
        }
        actions={
          isAdmin ? (
            <Button asChild>
              <Link to="/farmers/new">
                <Plus aria-hidden="true" />
                Register farmer
              </Link>
            </Button>
          ) : null
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput
            label="Search farmers"
            placeholder="Name, phone or farmer code"
            value={list.search}
            onChange={list.setSearch}
          />
          <FilterText label="State" value={list.filters.state} onChange={(value) => list.setFilter('state', value)} />
          <FilterText label="LGA" value={list.filters.lga} onChange={(value) => list.setFilter('lga', value)} />
          <FilterSelect
            label="Gender"
            value={list.filters.gender}
            options={GENDER_OPTIONS}
            onChange={(value) => list.setFilter('gender', value)}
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
          label="Farmers"
          columns={columns}
          rows={farmers.data?.results}
          rowKey={(farmer) => farmer.id}
          isLoading={farmers.isPending}
          error={farmers.error}
          onRetry={() => void farmers.refetch()}
          empty={empty}
        />
        <Pagination
          page={list.page}
          count={farmers.data?.count ?? 0}
          noun="farmers"
          onPageChange={list.setPage}
        />
      </section>
      <DeactivateFarmerDialog farmer={toDeactivate} onClose={() => setToDeactivate(null)} />
    </>
  )
}
