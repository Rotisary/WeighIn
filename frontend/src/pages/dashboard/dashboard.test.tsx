import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeDelivery } from '@/test/fixtures'
import { mockApi, page, type MockRequest } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import DashboardPage from '../DashboardPage'

const routes = [{ path: '/', element: <DashboardPage /> }]

const STATUSES = ['REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'ACCEPTED', 'REJECTED', 'STORED', 'RETURNED']

function overview(overrides: Record<string, unknown> = {}) {
  return {
    period: { date_from: null, date_to: null },
    totals: {
      total_farmers: 3,
      total_deliveries: 6,
      awaiting_inspection: 1,
      accepted_deliveries: 2,
      rejected_deliveries: 2,
      stored_deliveries: 1,
      quantity_received: '8300.00',
      quantity_accepted: '6500.00',
      quantity_stored: '4500.00',
      pending_payments: 1,
      outstanding_payment_amount: '200000.00',
      completed_payments: 1,
      completed_payment_amount: '900000.00',
    },
    by_crop: [{ crop: { id: 1, name: 'Maize' }, delivery_count: 4, quantity_received: '5800.00', quantity_accepted: '4500.00' }],
    by_date: [
      { delivery_date: '2026-11-29', delivery_count: 2, quantity_received: '4500.00' },
      { delivery_date: '2026-11-30', delivery_count: 1, quantity_received: '0.00' },
    ],
    by_status: STATUSES.map((status, index) => ({ status, count: index === 3 ? 2 : 0 })),
    top_farmers: [],
    inventory: [],
    ...overrides,
  }
}

const activity = page([
  {
    delivery_reference: 'DEL-2026-00002',
    from_status: 'AWAITING_INSPECTION',
    to_status: 'ACCEPTED',
    changed_by: { id: 3, full_name: 'Musa Ibrahim' },
    changed_at: '2026-11-30T10:00:00Z',
  },
  {
    delivery_reference: 'DEL-2026-00003',
    from_status: null,
    to_status: 'REGISTERED',
    changed_by: { id: 2, full_name: 'Samuel Ojo' },
    changed_at: '2026-11-30T09:00:00Z',
  },
])

function adminHandlers(overviewBody = overview()) {
  return {
    'GET /api/v1/dashboard/overview/': { body: overviewBody },
    'GET /api/v1/dashboard/activity/': { body: activity },
    'GET /api/v1/deliveries/': { body: page([makeDelivery()]) },
  }
}

const card = (name: string) => screen.getByRole('region', { name })

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('Admin dashboard', () => {
  it('shows the totals with their context lines', async () => {
    mockApi(adminHandlers())
    renderRoutes(routes, { path: '/', user: makeUser('ADMIN') })

    expect(await screen.findByRole('heading', { name: 'Welcome, Ngozi' })).toBeInTheDocument()
    expect(await within(card('Deliveries')).findByText('6')).toBeInTheDocument()
    expect(card('Deliveries')).toHaveTextContent('3 farmers registered')
    expect(card('Awaiting inspection')).toHaveTextContent('2 passed and 2 failed inspection')
    expect(card('Produce stored')).toHaveTextContent('4,500.00 kg')
    expect(card('Produce stored')).toHaveTextContent('Of 8,300.00 kg received (net weight)')
    expect(card('Outstanding payments')).toHaveTextContent('₦200,000.00')
    expect(card('Outstanding payments')).toHaveTextContent('1 pending; ₦900,000.00 paid')
    expect(screen.getByText('All deliveries to date.')).toBeInTheDocument()
  })

  it('feeds the charts from the overview series', async () => {
    mockApi(adminHandlers())
    renderRoutes(routes, { path: '/', user: makeUser('ADMIN') })

    const overTime = await screen.findByRole('table', { name: 'Deliveries per delivery date' })
    expect(within(overTime).getAllByRole('row').slice(1).map((row) => row.textContent)).toEqual([
      '29 Nov 202624,500.00 kg',
      '30 Nov 202610.00 kg',
    ])
    const statuses = screen.getByRole('list', { name: 'Deliveries by status' })
    expect(within(statuses).getAllByRole('listitem')).toHaveLength(7)
    expect(within(statuses).getByText('Accepted').nextSibling).toHaveTextContent('2')
    expect(screen.getByRole('table', { name: 'Quantity received by crop' })).toHaveTextContent('Maize45,800.00 kg4,500.00 kg')
    await userEvent.click(screen.getByRole('button', { name: 'Net weight' }))
    expect(screen.getByRole('button', { name: 'Net weight' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('sends the period from the URL and shows empty charts for a quiet period', async () => {
    const calls = mockApi(
      adminHandlers(overview({ by_date: [], by_crop: [], by_status: STATUSES.map((status) => ({ status, count: 0 })) })),
    )
    renderRoutes(routes, { path: '/?date_from=2026-02-01&date_to=2026-02-28', user: makeUser('ADMIN') })

    expect(await screen.findAllByText('No deliveries in this period')).toHaveLength(3)
    const request = calls.find((call: MockRequest) => call.path === '/api/v1/dashboard/overview/')!
    expect(request.query.get('date_from')).toBe('2026-02-01')
    expect(request.query.get('date_to')).toBe('2026-02-28')
    expect(screen.getByText('Deliveries dated 1 Feb 2026 to 28 Feb 2026.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All time' })).toBeInTheDocument()
  })

  it('lists recent activity and recent deliveries', async () => {
    mockApi(adminHandlers())
    renderRoutes(routes, { path: '/', user: makeUser('ADMIN') })

    const feed = await screen.findByRole('list', { name: 'Recent activity' })
    const items = within(feed).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Musa Ibrahim moved DEL-2026-00002 from Awaiting inspection to Accepted')
    expect(items[1]).toHaveTextContent('Samuel Ojo registered DEL-2026-00003')
    expect(within(items[0]).getByRole('link', { name: 'DEL-2026-00002' })).toHaveAttribute('href', '/deliveries/DEL-2026-00002')
    const recent = await screen.findByRole('table', { name: 'Recent deliveries' })
    expect(await within(recent).findByRole('link', { name: 'DEL-2026-00001' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Register farmer' })).toHaveAttribute('href', '/farmers/new')
  })

  it('shows the API error for a bad period with a retry', async () => {
    mockApi({
      ...adminHandlers(),
      'GET /api/v1/dashboard/overview/': {
        status: 400,
        body: {
          error: {
            code: 'validation_error',
            message: 'date_to must not be before date_from.',
            details: { date_to: ['date_to must not be before date_from.'] },
          },
        },
      },
    })
    renderRoutes(routes, { path: '/?date_from=2026-03-01&date_to=2026-02-01', user: makeUser('ADMIN') })

    const alert = await screen.findByText('date_to must not be before date_from.')
    expect(alert.closest('[role="alert"]')).not.toBeNull()
    expect(screen.getAllByRole('button', { name: 'Try again' }).length).toBeGreaterThan(0)
  })
})

describe('Role dashboards', () => {
  function counted(counts: Record<string, number>) {
    return (request: MockRequest) => ({
      body: page(
        request.query.get('page_size') === '5' ? [makeDelivery({ status: 'REGISTERED', net_weight: null })] : [],
        counts[request.query.get('status') ?? ''] ?? 0,
      ),
    })
  }

  it('gives receiving officers counts from their scoped delivery list', async () => {
    const calls = mockApi({ 'GET /api/v1/deliveries/': counted({ REGISTERED: 4, AWAITING_INSPECTION: 2, ACCEPTED: 7 }) })
    renderRoutes(routes, { path: '/', user: makeUser('RECEIVING_OFFICER') })

    expect(await within(card('Awaiting weighing')).findByText('4')).toBeInTheDocument()
    expect(await within(card('Awaiting inspection')).findByText('2')).toBeInTheDocument()
    expect(await within(card('Ready for storage')).findByText('7')).toBeInTheDocument()
    const statuses = calls.map((call) => call.query.get('status')).filter(Boolean).sort()
    expect(statuses).toEqual(['ACCEPTED', 'AWAITING_INSPECTION', 'REGISTERED'])
    expect(calls.some((call) => call.path.startsWith('/api/v1/dashboard/'))).toBe(false)
    expect(screen.getByRole('link', { name: 'Register delivery' })).toHaveAttribute('href', '/deliveries/new')
  })

  it('gives inspectors the queue and how many they assessed', async () => {
    const calls = mockApi({
      'GET /api/v1/quality-assessments/pending/': {
        body: page([makeDelivery({ status: 'AWAITING_INSPECTION', delivery_reference: 'DEL-2026-00009' })], 3),
      },
      'GET /api/v1/deliveries/': { body: page([], 8) },
    })
    renderRoutes(routes, { path: '/', user: makeUser('QUALITY_INSPECTOR') })

    expect(await within(card('Awaiting inspection')).findByText('3')).toBeInTheDocument()
    expect(await within(card('Assessed by you')).findByText('5')).toBeInTheDocument()
    const queue = screen.getByRole('table', { name: 'Inspection queue' })
    expect(await within(queue).findByRole('link', { name: 'Assess' })).toHaveAttribute(
      'href',
      '/deliveries/DEL-2026-00009/assess',
    )
    expect(calls.some((call) => call.path.startsWith('/api/v1/dashboard/'))).toBe(false)
  })
})
