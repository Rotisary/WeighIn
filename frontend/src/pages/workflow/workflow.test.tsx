import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DeliveryDetailPage from '@/pages/deliveries/DeliveryDetailPage'
import { makeDelivery } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import AssessmentPage from './AssessmentPage'
import { InspectionQueuePage, WeighingQueuePage } from './QueuePages'
import WeighingPage from './WeighingPage'

const routes = [
  { path: '/weighing', element: <WeighingQueuePage /> },
  { path: '/quality-assessments', element: <InspectionQueuePage /> },
  { path: '/deliveries/:reference', element: <DeliveryDetailPage /> },
  { path: '/deliveries/:reference/weighing', element: <WeighingPage /> },
  { path: '/deliveries/:reference/assess', element: <AssessmentPage /> },
]

const officer = makeUser('RECEIVING_OFFICER', { id: 2 })
const inspector = makeUser('QUALITY_INSPECTOR', { id: 4 })
const admin = makeUser('ADMIN', { id: 1 })
const REF = 'DEL-2026-00001'
const base = `/api/v1/deliveries/${REF}/`

const registered = makeDelivery({ status: 'REGISTERED', net_weight: null, received_by: { id: 2, full_name: 'Samuel Ojo' } })
const awaiting = makeDelivery({ status: 'AWAITING_INSPECTION', received_by: { id: 2, full_name: 'Samuel Ojo' } })
const rejected = makeDelivery({ status: 'REJECTED', received_by: { id: 2, full_name: 'Samuel Ojo' } })
const notFound = { status: 404, body: { error: { code: 'not_found', message: 'Not yet.', details: {} } } }

function detailHandlers(delivery = rejected) {
  return {
    [`GET ${base}`]: { body: delivery },
    [`GET ${base}timeline/`]: { body: [] },
    [`GET ${base}weighing/`]: notFound,
    [`GET ${base}quality-assessment/`]: notFound,
    [`GET ${base}warehouse-intake/`]: notFound,
    'GET /api/v1/payments/': { body: page([]) },
  }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('Weighing', () => {
  it('previews the net weight and refuses tare at or above gross', async () => {
    mockApi({ [`GET ${base}`]: { body: registered } })
    renderRoutes(routes, { path: `/deliveries/${REF}/weighing`, user: officer })

    await userEvent.type(await screen.findByLabelText(/Gross weight/), '6000')
    await userEvent.type(screen.getByLabelText(/Tare weight/), '1500')
    expect(screen.getByLabelText('Net weight preview')).toHaveTextContent('4,500.00 kg')

    await userEvent.clear(screen.getByLabelText(/Tare weight/))
    await userEvent.type(screen.getByLabelText(/Tare weight/), '7000')
    await userEvent.click(screen.getByRole('button', { name: 'Record weighing' }))
    expect(await screen.findByText('Tare weight must be less than gross weight.')).toBeInTheDocument()
  })

  it('records the weighing and returns to the delivery', async () => {
    const calls = mockApi({
      ...detailHandlers(awaiting),
      [`GET ${base}`]: { body: registered },
      [`POST ${base}weighing/`]: { status: 201, body: { net_weight: '4500.00' } },
    })
    renderRoutes(routes, { path: `/deliveries/${REF}/weighing`, user: officer })

    await userEvent.type(await screen.findByLabelText(/Gross weight/), '6000')
    await userEvent.type(screen.getByLabelText(/Tare weight/), '1500')
    await userEvent.click(screen.getByRole('button', { name: 'Record weighing' }))

    expect(await screen.findByText('Weighing recorded: net weight 4,500.00 kg.')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      gross_weight: '6000',
      tare_weight: '1500',
      unit: 'KG',
      remarks: '',
    })
  })

  it('does not offer the form once the delivery has been weighed', async () => {
    mockApi({ [`GET ${base}`]: { body: awaiting } })
    renderRoutes(routes, { path: `/deliveries/${REF}/weighing`, user: officer })

    expect(await screen.findByText('This delivery has already been weighed.')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Gross weight/)).not.toBeInTheDocument()
  })

  it('shows admins the weighing queue without actions', async () => {
    mockApi({ 'GET /api/v1/deliveries/': { body: page([registered]) } })
    renderRoutes(routes, { path: '/weighing', user: admin })

    expect(await screen.findByRole('link', { name: REF })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Record weighing' })).not.toBeInTheDocument()
  })
})

describe('Quality assessment', () => {
  async function fillAssessment(values: { moisture: string; grade: string; result: string }) {
    await userEvent.type(await screen.findByLabelText(/Moisture content/), values.moisture)
    await userEvent.type(screen.getByLabelText(/Foreign matter/), '1.20')
    await userEvent.type(screen.getByLabelText(/Damaged produce/), '2')
    await userEvent.click(screen.getByRole('radio', { name: values.grade }))
    await userEvent.click(screen.getByRole('radio', { name: new RegExp(`^${values.result}`) }))
  }

  it('checks percentage bounds and the grade rule', async () => {
    mockApi({ [`GET ${base}`]: { body: awaiting }, [`GET ${base}weighing/`]: notFound })
    renderRoutes(routes, { path: `/deliveries/${REF}/assess`, user: inspector })

    await fillAssessment({ moisture: '104', grade: 'Rejected', result: 'Passed' })
    await userEvent.click(screen.getByRole('button', { name: 'Review and submit' }))

    expect(await screen.findByText('Must be between 0 and 100.')).toBeInTheDocument()
    expect(screen.getByText('A REJECTED grade must have a FAILED result.')).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('asks for confirmation, then submits a rejection', async () => {
    let submitted = false
    const calls = mockApi({
      ...detailHandlers(rejected),
      [`GET ${base}`]: () => ({ body: submitted ? rejected : awaiting }),
      [`POST ${base}quality-assessment/`]: () => {
        submitted = true
        return { status: 201, body: {} }
      },
    })
    renderRoutes(routes, { path: `/deliveries/${REF}/assess`, user: inspector })

    await fillAssessment({ moisture: '18.40', grade: 'Rejected', result: 'Failed' })
    await userEvent.click(screen.getByRole('button', { name: 'Review and submit' }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent(`Reject ${REF}?`)
    expect(calls.some((call) => call.method === 'POST')).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Reject delivery' }))

    expect(await screen.findByText(`${REF} was rejected.`)).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      moisture_content: '18.40',
      foreign_matter_percentage: '1.20',
      damaged_produce_percentage: '2',
      quality_grade: 'REJECTED',
      assessment_result: 'FAILED',
      remarks: '',
    })
  })

  it('gives inspectors an Assess action in the queue', async () => {
    mockApi({ 'GET /api/v1/quality-assessments/pending/': { body: page([awaiting]) } })
    renderRoutes(routes, { path: '/quality-assessments', user: inspector })

    expect(await screen.findByRole('link', { name: 'Assess' })).toHaveAttribute('href', `/deliveries/${REF}/assess`)
    expect(screen.getByText('4,500.00 kg')).toBeInTheDocument()
  })
})

describe('Return', () => {
  it('returns a rejected delivery with remarks after confirmation', async () => {
    const calls = mockApi({
      ...detailHandlers(rejected),
      [`POST ${base}return/`]: { body: makeDelivery({ status: 'RETURNED' }) },
    })
    renderRoutes(routes, { path: `/deliveries/${REF}`, user: officer })

    await userEvent.click(await screen.findByRole('button', { name: 'Return to farmer' }))
    await userEvent.type(screen.getByLabelText('Remarks (optional)'), 'Collected at the gate')
    await userEvent.click(screen.getByRole('button', { name: 'Mark as returned' }))

    expect(await screen.findByText(`${REF} was marked as returned to the farmer.`)).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({ remarks: 'Collected at the gate' })
  })

  it('offers no workflow action to inspectors on a rejected delivery', async () => {
    mockApi(detailHandlers(rejected))
    renderRoutes(routes, { path: `/deliveries/${REF}`, user: inspector })

    await screen.findByRole('heading', { name: new RegExp(REF) })
    expect(screen.queryByRole('button', { name: 'Return to farmer' })).not.toBeInTheDocument()
  })
})
