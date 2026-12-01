import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DeliveryDetailPage from '@/pages/deliveries/DeliveryDetailPage'
import { makeDelivery, makePayment } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import NewPaymentPage from './NewPaymentPage'
import PaymentDetailPage from './PaymentDetailPage'
import PaymentListPage from './PaymentListPage'

const routes = [
  { path: '/payments', element: <PaymentListPage /> },
  { path: '/payments/new', element: <NewPaymentPage /> },
  { path: '/payments/:reference', element: <PaymentDetailPage /> },
  { path: '/deliveries/:reference', element: <DeliveryDetailPage /> },
]

const admin = makeUser('ADMIN')
const totals = { pending_count: 1, pending_amount: '2250000.00', paid_count: 2, paid_amount: '1500000.50' }
const paid = makePayment({
  id: 2,
  payment_reference: 'PAY-2026-00002',
  delivery_reference: 'DEL-2026-00002',
  status: 'PAID',
  payment_date: '2026-11-30',
})

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('PaymentListPage', () => {
  it('lists payments in Naira with the outstanding and completed totals', async () => {
    mockApi({
      'GET /api/v1/payments/': { body: page([makePayment(), paid]) },
      'GET /api/v1/payments/summary/': { body: totals },
    })
    renderRoutes(routes, { path: '/payments', user: admin })

    const link = await screen.findByRole('link', { name: 'PAY-2026-00001' })
    expect(link).toHaveAttribute('href', '/payments/PAY-2026-00001')
    const row = link.closest('tr')!
    expect(within(row).getByText('John Okafor')).toBeInTheDocument()
    expect(within(row).getByRole('link', { name: 'DEL-2026-00001' })).toHaveAttribute('href', '/deliveries/DEL-2026-00001')
    expect(within(row).getByText('4,500.00 kg')).toBeInTheDocument()
    expect(within(row).getByText('₦500.00')).toBeInTheDocument()
    expect(within(row).getByText('₦2,250,000.00')).toBeInTheDocument()
    expect(within(row).getByText('Pending')).toBeInTheDocument()
    const paidRow = screen.getByRole('link', { name: 'PAY-2026-00002' }).closest('tr')!
    expect(within(paidRow).getByText('Paid')).toBeInTheDocument()
    expect(within(paidRow).getByText('30 Nov 2026')).toBeInTheDocument()

    expect(await screen.findByText('₦1,500,000.50')).toBeInTheDocument()
    expect(screen.getByText('1 payment')).toBeInTheDocument()
    expect(screen.getByText('2 payments')).toBeInTheDocument()
  })

  it('sends search and filters to the list and the totals, without the page for totals', async () => {
    const calls = mockApi({
      'GET /api/v1/payments/': { body: page([], 0) },
      'GET /api/v1/payments/summary/': { body: { ...totals, pending_count: 0, paid_count: 0 } },
      'GET /api/v1/farmers/1/': { body: { id: 1, full_name: 'John Okafor' } },
    })
    renderRoutes(routes, {
      path: '/payments?search=PAY-2026&status=PAID&farmer=1&payment_date_after=2026-11-01&payment_date_before=2026-11-30&page=2',
      user: admin,
    })

    expect(await screen.findByText('No payments match these filters')).toBeInTheDocument()
    const list = calls.find((call) => call.path === '/api/v1/payments/')!
    const summary = calls.find((call) => call.path === '/api/v1/payments/summary/')!
    for (const call of [list, summary]) {
      expect(call.query.get('search')).toBe('PAY-2026')
      expect(call.query.get('status')).toBe('PAID')
      expect(call.query.get('farmer')).toBe('1')
      expect(call.query.get('payment_date_after')).toBe('2026-11-01')
      expect(call.query.get('payment_date_before')).toBe('2026-11-30')
    }
    expect(list.query.get('page')).toBe('2')
    expect(summary.query.has('page')).toBe(false)
    expect(await screen.findByText('Farmer: John Okafor')).toBeInTheDocument()
    expect(screen.getByText('Status: Paid')).toBeInTheDocument()
  })

  it('offers creating the first payment when there are none', async () => {
    mockApi({
      'GET /api/v1/payments/': { body: page([]) },
      'GET /api/v1/payments/summary/': { body: { ...totals, pending_count: 0, paid_count: 0 } },
    })
    renderRoutes(routes, { path: '/payments', user: admin })

    expect(await screen.findByText('No payment records yet')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Create payment' })[0]).toHaveAttribute('href', '/payments/new')
  })

  it('marks a pending payment paid from the row menu after confirmation', async () => {
    const calls = mockApi({
      'GET /api/v1/payments/': { body: page([makePayment()]) },
      'GET /api/v1/payments/summary/': { body: totals },
      'POST /api/v1/payments/PAY-2026-00001/mark-paid/': {
        body: makePayment({ status: 'PAID', payment_date: '2026-12-01' }),
      },
    })
    renderRoutes(routes, { path: '/payments', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Actions for PAY-2026-00001' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Mark as paid' }))
    expect(screen.getByText(/John Okafor was paid ₦2,250,000.00 outside WeighIn/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Mark as paid' }))

    expect(await screen.findByText('PAY-2026-00001 was marked as paid.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(true)
  })
})

describe('PaymentDetailPage', () => {
  it('shows the payment and marks it paid after confirmation', async () => {
    let status = 'PENDING'
    const calls = mockApi({
      'GET /api/v1/payments/PAY-2026-00001/': () => ({
        body: status === 'PAID' ? makePayment({ status: 'PAID', payment_date: '2026-12-01' }) : makePayment(),
      }),
      'POST /api/v1/payments/PAY-2026-00001/mark-paid/': () => {
        status = 'PAID'
        return { body: makePayment({ status: 'PAID', payment_date: '2026-12-01' }) }
      },
    })
    renderRoutes(routes, { path: '/payments/PAY-2026-00001', user: admin })

    expect(await screen.findByText('₦2,250,000.00 owed to John Okafor.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'DEL-2026-00001' })).toHaveAttribute('href', '/deliveries/DEL-2026-00001')
    expect(screen.getByText('₦500.00')).toBeInTheDocument()
    expect(screen.getByText('Ada Admin')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Mark as paid' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('The payment date is set to today')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Mark as paid' }))

    // Sonner keeps toasts between tests, so the list test's toast may still be shown.
    expect((await screen.findAllByText('PAY-2026-00001 was marked as paid.')).length).toBeGreaterThan(0)
    expect(await screen.findByText('₦2,250,000.00 paid to John Okafor on 1 Dec 2026.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as paid' })).not.toBeInTheDocument()
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1)
  })

  it('shows not found for an unknown reference', async () => {
    mockApi({})
    renderRoutes(routes, { path: '/payments/PAY-2026-09999', user: admin })

    expect(await screen.findByText('This payment was not found')).toBeInTheDocument()
  })
})

describe('NewPaymentPage', () => {
  const stored = makeDelivery({
    id: 3,
    delivery_reference: 'DEL-2026-00003',
    status: 'STORED',
    net_weight: '1200.50',
    farmer: { id: 2, farmer_code: 'FARM-2026-00002', full_name: 'Aisha Bello', phone_number: '+2348031111111' },
  })

  function handlers(post: { status?: number; body?: unknown } = { status: 201, body: makePayment() }) {
    return {
      'GET /api/v1/deliveries/': (request: { query: URLSearchParams }) => ({
        body: page(request.query.get('status') === 'STORED' ? [stored] : [makeDelivery()]),
      }),
      'POST /api/v1/payments/': post,
      'GET /api/v1/payments/PAY-2026-00001/': { body: makePayment() },
    }
  }

  it('creates a payment for the delivery passed in the URL and opens it', async () => {
    const calls = mockApi(handlers())
    renderRoutes(routes, { path: '/payments/new?delivery=DEL-2026-00003', user: admin })

    expect(await screen.findByText('Aisha Bello')).toBeInTheDocument()
    expect(screen.getByText('1,200.50 kg')).toBeInTheDocument()
    const statuses = calls.filter((call) => call.path === '/api/v1/deliveries/').map((call) => call.query.get('status'))
    expect(statuses.sort()).toEqual(['ACCEPTED', 'STORED'])

    await userEvent.type(screen.getByLabelText(/Price per kg/), '450.5')
    await userEvent.type(screen.getByLabelText(/Remarks/), 'November rate')
    await userEvent.click(screen.getByRole('button', { name: 'Create payment' }))

    expect(await screen.findByText('₦2,250,000.00 owed to John Okafor.')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      delivery: 'DEL-2026-00003',
      price_per_unit: '450.5',
      remarks: 'November rate',
    })
  }, 15000)

  it('refuses a missing delivery and a price that is not above zero', async () => {
    const calls = mockApi(handlers())
    renderRoutes(routes, { path: '/payments/new', user: admin })

    await userEvent.type(await screen.findByLabelText(/Price per kg/), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Create payment' }))

    expect(await screen.findByText('Price must be greater than 0.')).toBeInTheDocument()
    expect(screen.getByText('Choose the delivery to pay for.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })

  it('shows a workflow conflict from the API above the form', async () => {
    mockApi(
      handlers({
        status: 409,
        body: { error: { code: 'workflow_error', message: 'This delivery already has a payment record.', details: {} } },
      }),
    )
    renderRoutes(routes, { path: '/payments/new?delivery=DEL-2026-00001', user: admin })

    await userEvent.type(await screen.findByLabelText(/Price per kg/), '500')
    await userEvent.click(screen.getByRole('button', { name: 'Create payment' }))

    expect(await screen.findByText('This delivery already has a payment record.')).toBeInTheDocument()
  })

  it('links an accepted delivery without a payment to the create form', async () => {
    const base = '/api/v1/deliveries/DEL-2026-00001/'
    const missing = { status: 404, body: { error: { code: 'not_found', message: 'Not yet.', details: {} } } }
    mockApi({
      [`GET ${base}`]: { body: makeDelivery() },
      [`GET ${base}timeline/`]: { body: [] },
      [`GET ${base}weighing/`]: missing,
      [`GET ${base}quality-assessment/`]: missing,
      [`GET ${base}warehouse-intake/`]: missing,
      'GET /api/v1/payments/': { body: page([]) },
    })
    renderRoutes(routes, { path: '/deliveries/DEL-2026-00001', user: admin })

    const link = await screen.findByRole('link', { name: 'Create payment' })
    expect(link).toHaveAttribute('href', '/payments/new?delivery=DEL-2026-00001')
  })
})
