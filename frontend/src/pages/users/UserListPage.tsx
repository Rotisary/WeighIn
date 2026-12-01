import { Ban, Pencil, Plus, UserCog } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import type { User } from '@/api/auth'
import { useUsers } from '@/api/users'
import { ROLE_LABELS, type Role } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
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

import { DeactivateUserDialog } from './DeactivateUserDialog'

const FILTERS = ['role', 'is_active'] as const
const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))
const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
]

export default function UserListPage() {
  const { user: me } = useAuth()
  const list = useListParams(FILTERS)
  const users = useUsers(list.query)
  const [toDeactivate, setToDeactivate] = useState<User | null>(null)

  const chips: Chip[] = []
  if (list.search) {
    chips.push({ key: 'search', label: `Search: ${list.search}`, onRemove: () => list.setSearch('') })
  }
  if (list.filters.role) {
    chips.push({
      key: 'role',
      label: `Role: ${ROLE_LABELS[list.filters.role as Role] ?? list.filters.role}`,
      onRemove: () => list.setFilter('role', ''),
    })
  }
  if (list.filters.is_active) {
    chips.push({
      key: 'is_active',
      label: `Status: ${list.filters.is_active === 'true' ? 'Active' : 'Inactive'}`,
      onRemove: () => list.setFilter('is_active', ''),
    })
  }

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      cell: (user) => (
        <span className="flex items-center gap-1.5">
          <Link to={`/users/${user.id}/edit`} className="font-medium text-primary hover:underline">
            {user.first_name} {user.last_name}
          </Link>
          {user.id === me?.id ? (
            <span className="rounded-full bg-accent px-1.5 text-[11px] text-accent-foreground">You</span>
          ) : null}
        </span>
      ),
    },
    { key: 'email', header: 'Email', cell: (user) => user.email },
    { key: 'role', header: 'Role', cell: (user) => ROLE_LABELS[user.role] },
    { key: 'status', header: 'Status', cell: (user) => <ActiveBadge isActive={user.is_active} /> },
    { key: 'added', header: 'Added', cell: (user) => formatDate(user.created_at) },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (user) => (
        <RowActions
          label={`Actions for ${user.first_name} ${user.last_name}`}
          actions={[
            { label: 'Edit', icon: Pencil, to: `/users/${user.id}/edit` },
            ...(user.is_active && user.id !== me?.id
              ? [{ label: 'Deactivate', icon: Ban, destructive: true, onSelect: () => setToDeactivate(user) }]
              : []),
          ]}
        />
      ),
    },
  ]

  const empty =
    chips.length > 0 ? (
      <EmptyState
        title="No users match these filters"
        description="Try a different search or remove a filter."
        action={
          <Button variant="outline" size="sm" onClick={list.clearAll}>
            Clear filters
          </Button>
        }
      />
    ) : (
      <EmptyState icon={<UserCog aria-hidden="true" />} title="No users yet" description="Add the staff who use WeighIn." />
    )

  return (
    <>
      <PageHeader
        title="User Management"
        description="Staff accounts and their roles. Deactivated accounts cannot sign in; accounts are never deleted."
        actions={
          <Button asChild>
            <Link to="/users/new">
              <Plus aria-hidden="true" />
              Add user
            </Link>
          </Button>
        }
      />
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <SearchInput label="Search users" placeholder="Name or email" value={list.search} onChange={list.setSearch} />
          <FilterSelect
            label="Role"
            value={list.filters.role}
            options={ROLE_OPTIONS}
            onChange={(value) => list.setFilter('role', value)}
            className="w-48"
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
          label="Users"
          columns={columns}
          rows={users.data?.results}
          rowKey={(user) => user.id}
          isLoading={users.isPending}
          error={users.error}
          onRetry={() => void users.refetch()}
          empty={empty}
        />
        <Pagination page={list.page} count={users.data?.count ?? 0} noun="users" onPageChange={list.setPage} />
      </section>
      <DeactivateUserDialog user={toDeactivate} onClose={() => setToDeactivate(null)} />
    </>
  )
}
