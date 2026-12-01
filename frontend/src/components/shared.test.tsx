import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ApiError } from '@/api/client'
import { statusLabel, statusTone } from '@/lib/status'

import { DataTable } from './DataTable'
import { Pagination, pageSummary } from './Pagination'
import { StatCard } from './StatCard'
import { StatusBadge } from './StatusBadge'

describe('status tones', () => {
  it('gives every status its one colour', () => {
    expect(statusTone('REGISTERED')).toBe('neutral')
    expect(statusTone('WEIGHED')).toBe('neutral')
    expect(statusTone('AWAITING_INSPECTION')).toBe('warning')
    expect(statusTone('PENDING')).toBe('warning')
    expect(statusTone('ACCEPTED')).toBe('success')
    expect(statusTone('STORED')).toBe('success')
    expect(statusTone('PAID')).toBe('success')
    expect(statusTone('REJECTED')).toBe('danger')
    expect(statusTone('RETURNED')).toBe('muted')
  })

  it('labels statuses for people', () => {
    expect(statusLabel('AWAITING_INSPECTION')).toBe('Awaiting inspection')
    render(<StatusBadge status="STORED" />)
    expect(screen.getByText('Stored')).toHaveClass('bg-success-soft')
  })
})

describe('pageSummary', () => {
  it('describes the rows on a page', () => {
    expect(pageSummary(1, 64)).toEqual({ pages: 4, first: 1, last: 20 })
    expect(pageSummary(4, 64)).toEqual({ pages: 4, first: 61, last: 64 })
    expect(pageSummary(1, 0)).toEqual({ pages: 1, first: 0, last: 0 })
  })

  it('moves between pages', async () => {
    const onPageChange = vi.fn()
    render(<Pagination page={1} count={64} noun="farmers" onPageChange={onPageChange} />)

    expect(screen.getByText(/of 64 farmers/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })
})

describe('DataTable', () => {
  const columns = [{ key: 'name', header: 'Name', cell: (row: { name: string }) => row.name }]

  it('shows rows', () => {
    render(
      <DataTable
        label="Crops"
        columns={columns}
        rows={[{ name: 'Maize' }]}
        rowKey={(row) => row.name}
        isLoading={false}
        error={null}
        empty={<p>No crops</p>}
      />,
    )
    expect(screen.getByRole('cell', { name: 'Maize' })).toBeInTheDocument()
  })

  it('shows the empty state', () => {
    render(
      <DataTable
        label="Crops"
        columns={columns}
        rows={[]}
        rowKey={(row) => row.name}
        isLoading={false}
        error={null}
        empty={<p>No crops</p>}
      />,
    )
    expect(screen.getByText('No crops')).toBeInTheDocument()
  })

  it('shows the error with a retry', async () => {
    const onRetry = vi.fn()
    render(
      <DataTable
        label="Crops"
        columns={columns}
        rows={undefined}
        rowKey={(row) => row.name}
        isLoading={false}
        error={new ApiError(500, 'unexpected_error', 'Something went wrong. Please try again.')}
        onRetry={onRetry}
        empty={<p>No crops</p>}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(onRetry).toHaveBeenCalled()
  })
})

describe('StatCard', () => {
  it('shows a skeleton until the value arrives, then the value and its context', () => {
    const { rerender } = render(<StatCard label="Deliveries" icon={null} value={undefined} context="3 farmers registered" />)
    const card = screen.getByRole('region', { name: 'Deliveries' })
    expect(card).not.toHaveTextContent('3 farmers registered')
    expect(card.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2)

    rerender(<StatCard label="Deliveries" icon={null} value="186" context="3 farmers registered" />)
    expect(card).toHaveTextContent('186')
    expect(card).toHaveTextContent('3 farmers registered')
  })
})
