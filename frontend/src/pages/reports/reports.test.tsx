import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeCrop, makePayment, makeWarehouse } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import ReportsPage from './ReportsPage'

const routes = [{ path: '/reports/:report', element: <ReportsPage /> }]
const admin = makeUser('ADMIN')

const row = {
  delivery_reference: 'DEL-2026-00001',
  farmer: { id: 1, farmer_code: 'FARM-2026-00001', full_name: 'John Okafor', phone_number: '+2348031234567' },
  crop: { id: 1, name: 'Maize' },
  delivery_date: '2026-11-29',
  net_weight: '4500.00',
  assessment_result: 'PASSED',
  status: 'STORED',
  warehouse: { id: 1, name: 'Main Maize Warehouse' },
  payment_status: 'PENDING',
}
const registered = {
  ...row,
  delivery_reference: 'DEL-2026-00002',
  net_weight: null,
  assessment_result: null,
  status: 'REGISTERED',
  warehouse: null,
  payment_status: null,
}

const lookups = {
  'GET /api/v1/crops/': { body: page([makeCrop()]) },
  'GET /api/v1/farmers/1/': { body: { id: 1, full_name: 'John Okafor' } },
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('Delivery report', () => {
  it('lists each delivery with the outcome of every step', async () => {
    mockApi({ ...lookups, 'GET /api/v1/reports/deliveries/': { body: page([row, registered]) } })
    renderRoutes(routes, { path: '/reports/deliveries', user: admin })

    const link = await screen.findByRole('link', { name: 'DEL-2026-00001' })
    const cells = within(link.closest('tr')!)
    expect(cells.getByText('4,500.00 kg')).toBeInTheDocument()
    expect(cells.getByText('Passed')).toBeInTheDocument()
    expect(cells.getByText('Stored')).toBeInTheDocument()
    expect(cells.getByText('Main Maize Warehouse')).toBeInTheDocument()
    expect(cells.getByText('Pending')).toBeInTheDocument()
    const other = within(screen.getByRole('link', { name: 'DEL-2026-00002' }).closest('tr')!)
    expect(other.getAllByText('-')).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'Deliveries' })).toHaveAttribute('aria-current', 'page')
  })

  it('sends the filters to the report and the CSV export, without the page', async () => {
    const createObjectURL = vi.fn(() => 'blob:report')
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() }))
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const calls = mockApi({
      ...lookups,
      'GET /api/v1/reports/deliveries/': { body: page([row], 30) },
      'GET /api/v1/reports/deliveries/export/': { body: 'delivery_reference' },
    })
    renderRoutes(routes, {
      path: '/reports/deliveries?date_from=2026-11-01&date_to=2026-11-30&farmer=1&crop=1&status=STORED&page=2',
      user: admin,
    })

    await screen.findByRole('link', { name: 'DEL-2026-00001' })
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

    expect(await screen.findByText('The delivery report was downloaded.')).toBeInTheDocument()
    const list = calls.find((call) => call.path === '/api/v1/reports/deliveries/')!
    const exported = calls.find((call) => call.path === '/api/v1/reports/deliveries/export/')!
    for (const call of [list, exported]) {
      expect(call.query.get('date_from')).toBe('2026-11-01')
      expect(call.query.get('date_to')).toBe('2026-11-30')
      expect(call.query.get('farmer')).toBe('1')
      expect(call.query.get('crop')).toBe('1')
      expect(call.query.get('status')).toBe('STORED')
    }
    expect(list.query.get('page')).toBe('2')
    expect(exported.query.has('page')).toBe(false)
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(click).toHaveBeenCalledOnce()
    click.mockRestore()
  })

  it('shows the API message when the export fails', async () => {
    mockApi({
      ...lookups,
      'GET /api/v1/reports/deliveries/': { body: page([row]) },
      'GET /api/v1/reports/deliveries/export/': {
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
    renderRoutes(routes, { path: '/reports/deliveries', user: admin })

    await screen.findByRole('link', { name: 'DEL-2026-00001' })
    await userEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

    expect(await screen.findByText('date_to must not be before date_from.')).toBeInTheDocument()
  })
})

describe('Payment report', () => {
  it('shows the totals from the summary and sends the filters', async () => {
    const calls = mockApi({
      ...lookups,
      'GET /api/v1/reports/payments/': {
        body: {
          ...page([makePayment()]),
          summary: { pending_count: 1, pending_amount: '2250000.00', paid_count: 3, paid_amount: '4100000.50' },
        },
      },
    })
    renderRoutes(routes, {
      path: '/reports/payments?status=PENDING&farmer=1&payment_date_after=2026-11-01&search=PAY',
      user: admin,
    })

    expect(await within(screen.getByRole('region', { name: 'Completed (paid)' })).findByText('₦4,100,000.50')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Completed (paid)' })).toHaveTextContent('3 payments')
    expect(screen.getByRole('region', { name: 'Outstanding (pending)' })).toHaveTextContent('1 payment')
    const table = screen.getByRole('table', { name: 'Payment report' })
    expect(await within(table).findByRole('link', { name: 'PAY-2026-00001' })).toBeInTheDocument()
    const request = calls.find((call) => call.path === '/api/v1/reports/payments/')!
    expect(request.query.get('status')).toBe('PENDING')
    expect(request.query.get('farmer')).toBe('1')
    expect(request.query.get('payment_date_after')).toBe('2026-11-01')
    expect(request.query.get('search')).toBe('PAY')
  })
})

describe('Inventory report', () => {
  it('reuses the inventory view grouped by crop', async () => {
    mockApi({
      ...lookups,
      'GET /api/v1/warehouses/': { body: page([makeWarehouse()]) },
      'GET /api/v1/reports/inventory/': {
        body: [{ warehouse: { id: 1, name: 'Zaria Central Store' }, crop: { id: 1, name: 'Maize', default_unit: 'KG' }, total_quantity: '4500.00' }],
      },
    })
    renderRoutes(routes, { path: '/reports/inventory', user: admin })

    const table = await screen.findByRole('table', { name: 'Maize stock' })
    expect(table).toHaveTextContent('Zaria Central Store4,500.00 kg')
  })
})
