import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeCrop, makeDelivery, makeFarmer, makePayment } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import DeliveryDetailPage from './DeliveryDetailPage'
import DeliveryListPage from './DeliveryListPage'
import NewDeliveryPage from './NewDeliveryPage'

const routes = [
  { path: '/deliveries', element: <DeliveryListPage /> },
  { path: '/deliveries/new', element: <NewDeliveryPage /> },
  { path: '/deliveries/:reference', element: <DeliveryDetailPage /> },
]

const admin = makeUser('ADMIN')
const officer = makeUser('RECEIVING_OFFICER', { id: 2, first_name: 'Samuel', last_name: 'Ojo' })
const inspector = makeUser('QUALITY_INSPECTOR')

const notYet = (message: string) => ({
  status: 404,
  body: { error: { code: 'not_found', message, details: {} } },
})

function history(...statuses: string[]) {
  return statuses.map((to_status, index) => ({
    from_status: index === 0 ? null : statuses[index - 1],
    to_status,
    changed_by: { id: 2, full_name: 'Samuel Ojo' },
    changed_at: '2026-11-29T08:20:00Z',
    note: '',
  }))
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('DeliveryListPage', () => {
  it('lists deliveries with a dash until weighed', async () => {
    mockApi({
      'GET /api/v1/deliveries/': {
        body: page([makeDelivery({ status: 'REGISTERED', net_weight: null, delivery_reference: 'DEL-2026-00002' })]),
      },
      'GET /api/v1/crops/': { body: page([makeCrop()]) },
    })
    renderRoutes(routes, { path: '/deliveries', user: officer })

    const row = (await screen.findByRole('link', { name: 'DEL-2026-00002' })).closest('tr')!
    expect(within(row).getByText('4,500.00 kg')).toBeInTheDocument()
    expect(within(row).getByText('-')).toBeInTheDocument()
    expect(within(row).getByText('Registered')).toBeInTheDocument()
    expect(within(row).getByText('You')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Register delivery' })).toBeInTheDocument()
  })

  it('sends status and date filters from the URL', async () => {
    const calls = mockApi({
      'GET /api/v1/deliveries/': { body: page([]) },
      'GET /api/v1/crops/': { body: page([makeCrop()]) },
    })
    renderRoutes(routes, {
      path: '/deliveries?status=ACCEPTED&delivery_date_after=2026-11-01',
      user: admin,
    })

    expect(await screen.findByText('No deliveries match these filters')).toBeInTheDocument()
    const listCall = calls.find((call) => call.path === '/api/v1/deliveries/')!
    expect(listCall.query.get('status')).toBe('ACCEPTED')
    expect(listCall.query.get('delivery_date_after')).toBe('2026-11-01')
    expect(screen.getByRole('button', { name: 'Remove filter Status: Accepted' })).toBeInTheDocument()
  })

  it('gives inspectors no farmer or crop filters', async () => {
    const calls = mockApi({ 'GET /api/v1/deliveries/': { body: page([makeDelivery({ status: 'AWAITING_INSPECTION' })]) } })
    renderRoutes(routes, { path: '/deliveries', user: inspector })

    await screen.findByRole('link', { name: 'DEL-2026-00001' })
    expect(screen.queryByRole('combobox', { name: 'Crop' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Filter by farmer' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Register delivery' })).not.toBeInTheDocument()
    expect(calls.every((call) => call.path === '/api/v1/deliveries/')).toBe(true)
  })
})

describe('NewDeliveryPage', () => {
  it('asks for the farmer, crop, quantity and location', async () => {
    mockApi({ 'GET /api/v1/crops/': { body: page([makeCrop()]) } })
    renderRoutes(routes, { path: '/deliveries/new', user: officer })

    await userEvent.click(screen.getByRole('button', { name: 'Register delivery' }))

    expect(await screen.findByText('Choose the farmer.')).toBeInTheDocument()
    expect(screen.getByText('Choose the crop.')).toBeInTheDocument()
    expect(screen.getByText('Enter the estimated quantity.')).toBeInTheDocument()
    expect(screen.getByText('Enter where the produce was delivered.')).toBeInTheDocument()
  })

  it('rejects a zero quantity', async () => {
    mockApi({ 'GET /api/v1/crops/': { body: page([makeCrop()]) } })
    renderRoutes(routes, { path: '/deliveries/new', user: officer })

    await userEvent.type(screen.getByLabelText(/Estimated quantity/), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Register delivery' }))

    expect(
      await screen.findByText('Enter a quantity greater than 0, with up to two decimals.'),
    ).toBeInTheDocument()
  })

  it('registers a delivery for a picked farmer and opens it', async () => {
    const calls = mockApi({
      'GET /api/v1/crops/': { body: page([makeCrop()]) },
      'GET /api/v1/farmers/': { body: page([makeFarmer()]) },
      'POST /api/v1/deliveries/': { status: 201, body: makeDelivery({ status: 'REGISTERED', net_weight: null }) },
      'GET /api/v1/deliveries/DEL-2026-00001/': { body: makeDelivery({ status: 'REGISTERED', net_weight: null }) },
      'GET /api/v1/deliveries/DEL-2026-00001/timeline/': { body: history('REGISTERED') },
    })
    renderRoutes(routes, { path: '/deliveries/new', user: officer })

    await userEvent.type(screen.getByRole('combobox', { name: /Farmer/ }), 'okafor')
    // Pick from the debounced search's results; the first (unfiltered) list is replaced when it runs.
    await waitFor(() =>
      expect(calls.some((call) => call.path === '/api/v1/farmers/' && call.query.get('search') === 'okafor')).toBe(true),
    )
    await userEvent.click(await screen.findByRole('option', { name: /John Okafor/ }))
    expect(screen.getByRole('button', { name: 'Clear farmer John Okafor' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: /Crop/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Maize' }))
    await userEvent.type(screen.getByLabelText(/Estimated quantity/), '4500')
    await userEvent.type(screen.getByLabelText(/Delivery location/), 'Zaria collection centre')
    await userEvent.click(screen.getByRole('button', { name: 'Register delivery' }))

    expect(await screen.findByText('Delivery DEL-2026-00001 was registered.')).toBeInTheDocument()
    const post = calls.find((call) => call.method === 'POST')!
    expect(post.body).toMatchObject({
      farmer: 1,
      crop: 1,
      estimated_quantity: '4500',
      delivery_location: 'Zaria collection centre',
      unit: 'KG',
    })
    expect(await screen.findByText('Not weighed yet')).toBeInTheDocument()
  }, 15000)
})

describe('DeliveryDetailPage', () => {
  it('shows a registered delivery waiting for weighing', async () => {
    mockApi({
      'GET /api/v1/deliveries/DEL-2026-00001/': { body: makeDelivery({ status: 'REGISTERED', net_weight: null }) },
      'GET /api/v1/deliveries/DEL-2026-00001/timeline/': { body: history('REGISTERED') },
      'GET /api/v1/deliveries/DEL-2026-00001/weighing/': notYet('This delivery has not been weighed yet.'),
      'GET /api/v1/deliveries/DEL-2026-00001/quality-assessment/': notYet('Not assessed.'),
      'GET /api/v1/deliveries/DEL-2026-00001/warehouse-intake/': notYet('Not stored.'),
    })
    renderRoutes(routes, { path: '/deliveries/DEL-2026-00001', user: officer })

    expect(await screen.findByText('Not weighed yet')).toBeInTheDocument()
    expect(screen.getByText('Not inspected yet')).toBeInTheDocument()
    expect(screen.getByText('Not stored yet')).toBeInTheDocument()
    expect(document.body.textContent).toContain('Weighed (next)')
    expect(screen.queryByText('Payment')).not.toBeInTheDocument()
  })

  it('shows weighing, assessment and payment for an accepted delivery to admins', async () => {
    mockApi({
      'GET /api/v1/deliveries/DEL-2026-00001/': { body: makeDelivery() },
      'GET /api/v1/deliveries/DEL-2026-00001/timeline/': {
        body: history('REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'ACCEPTED'),
      },
      'GET /api/v1/deliveries/DEL-2026-00001/weighing/': {
        body: {
          delivery_reference: 'DEL-2026-00001',
          delivery_status: 'ACCEPTED',
          gross_weight: '6000.00',
          tare_weight: '1500.00',
          net_weight: '4500.00',
          unit: 'KG',
          weighed_by: { id: 2, full_name: 'Samuel Ojo' },
          weighing_date: '2026-11-29',
          remarks: '',
          created_at: '2026-11-29T10:05:00Z',
        },
      },
      'GET /api/v1/deliveries/DEL-2026-00001/quality-assessment/': {
        body: {
          delivery_reference: 'DEL-2026-00001',
          delivery_status: 'ACCEPTED',
          moisture_content: '12.50',
          foreign_matter_percentage: '1.20',
          damaged_produce_percentage: '2.00',
          quality_grade: 'GRADE_A',
          assessment_result: 'PASSED',
          remarks: 'Clean grain.',
          inspected_by: { id: 4, full_name: 'Aisha Bello' },
          inspection_date: '2026-11-29',
          created_at: '2026-11-29T16:03:00Z',
        },
      },
      'GET /api/v1/deliveries/DEL-2026-00001/warehouse-intake/': notYet('Not stored.'),
      'GET /api/v1/payments/': { body: page([makePayment()]) },
    })
    renderRoutes(routes, { path: '/deliveries/DEL-2026-00001', user: admin })

    expect(await screen.findByText('6,000.00 kg')).toBeInTheDocument()
    expect(await screen.findByText('12.50%')).toBeInTheDocument()
    expect(screen.getByText('Grade A')).toBeInTheDocument()
    expect(screen.getByText('Passed')).toBeInTheDocument()
    expect(await screen.findByText('PAY-2026-00001')).toBeInTheDocument()
    expect(document.body.textContent).toContain('Inspected: accepted (completed)')
    expect(document.body.textContent).toContain('Stored (next)')
  })

  it('says when a delivery is outside the user scope', async () => {
    mockApi({})
    renderRoutes(routes, { path: '/deliveries/DEL-2026-09999', user: inspector })

    expect(await screen.findByText('This delivery was not found')).toBeInTheDocument()
  })
})
