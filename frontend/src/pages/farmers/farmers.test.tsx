import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeFarmer, makeDelivery, makePayment, makeTotals } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import FarmerDetailPage from './FarmerDetailPage'
import { EditFarmerPage, NewFarmerPage } from './FarmerFormPage'
import FarmerListPage from './FarmerListPage'

const routes = [
  { path: '/farmers', element: <FarmerListPage /> },
  { path: '/farmers/new', element: <NewFarmerPage /> },
  { path: '/farmers/:id', element: <FarmerDetailPage /> },
  { path: '/farmers/:id/edit', element: <EditFarmerPage /> },
]

const admin = makeUser('ADMIN')
const officer = makeUser('RECEIVING_OFFICER')

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('FarmerListPage', () => {
  it('lists farmers with their details', async () => {
    mockApi({ 'GET /api/v1/farmers/': { body: page([makeFarmer()]) } })
    renderRoutes(routes, { path: '/farmers', user: admin })

    const link = await screen.findByRole('link', { name: 'John Okafor' })
    expect(link).toHaveAttribute('href', '/farmers/1')
    const row = link.closest('tr')!
    expect(within(row).getByText('+2348031234567')).toBeInTheDocument()
    expect(within(row).getByText('Kaduna / Zaria')).toBeInTheDocument()
    expect(within(row).getByText('Active')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Register farmer' })).toBeInTheDocument()
  })

  it('sends search and filters from the URL and shows them as chips', async () => {
    const calls = mockApi({ 'GET /api/v1/farmers/': { body: page([]) } })
    renderRoutes(routes, { path: '/farmers?search=okafor&state=Kaduna', user: admin })

    expect(await screen.findByText('No farmers match these filters')).toBeInTheDocument()
    expect(calls[0].query.get('search')).toBe('okafor')
    expect(calls[0].query.get('state')).toBe('Kaduna')
    expect(screen.getByRole('button', { name: 'Remove filter State: Kaduna' })).toBeInTheDocument()
  })

  it('shows an error with a retry', async () => {
    mockApi({ 'GET /api/v1/farmers/': { status: 500, body: '' } })
    renderRoutes(routes, { path: '/farmers', user: admin })

    expect(await screen.findByRole('alert', {}, { timeout: 8000 })).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  }, 12000)

  it('gives receiving officers a read-only list', async () => {
    mockApi({ 'GET /api/v1/farmers/': { body: page([makeFarmer()]) } })
    renderRoutes(routes, { path: '/farmers', user: officer })

    await screen.findByRole('link', { name: 'John Okafor' })
    expect(screen.queryByRole('link', { name: 'Register farmer' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Status' })).not.toBeInTheDocument()
  })
})

describe('FarmerDetailPage', () => {
  it('shows totals and history to admins', async () => {
    mockApi({
      'GET /api/v1/farmers/1/': { body: makeFarmer() },
      'GET /api/v1/farmers/1/summary/': { body: makeTotals() },
      'GET /api/v1/farmers/1/deliveries/': { body: page([makeDelivery()]) },
      'GET /api/v1/farmers/1/payments/': { body: page([makePayment()]) },
    })
    renderRoutes(routes, { path: '/farmers/1', user: admin })

    expect(await screen.findByRole('heading', { name: /John Okafor/ })).toBeInTheDocument()
    expect(await screen.findByText('9,500.00 kg')).toBeInTheDocument()
    expect(screen.getAllByText('₦2,250,000.00').length).toBeGreaterThan(0)
    const deliveryLinks = await screen.findAllByRole('link', { name: 'DEL-2026-00001' })
    expect(deliveryLinks[0]).toHaveAttribute('href', '/deliveries/DEL-2026-00001')
    expect(screen.getByText('PAY-2026-00001')).toBeInTheDocument()
  })

  it('shows receiving officers the farmer details only', async () => {
    const calls = mockApi({ 'GET /api/v1/farmers/1/': { body: makeFarmer() } })
    renderRoutes(routes, { path: '/farmers/1', user: officer })

    expect(await screen.findByRole('heading', { name: /John Okafor/ })).toBeInTheDocument()
    expect(screen.queryByText('Totals')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument()
    expect(calls.map((call) => call.path)).toEqual(['/api/v1/farmers/1/'])
  })

  it('deactivates after confirmation', async () => {
    const calls = mockApi({
      'GET /api/v1/farmers/1/': { body: makeFarmer() },
      'GET /api/v1/farmers/1/summary/': { body: makeTotals() },
      'GET /api/v1/farmers/1/deliveries/': { body: page([]) },
      'GET /api/v1/farmers/1/payments/': { body: page([]) },
      'POST /api/v1/farmers/1/deactivate/': { body: makeFarmer({ is_active: false }) },
    })
    renderRoutes(routes, { path: '/farmers/1', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Deactivate John Okafor?')
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate farmer' }))

    expect(await screen.findByText('John Okafor was deactivated.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST' && call.path === '/api/v1/farmers/1/deactivate/')).toBe(true)
  })

  it('says when a farmer does not exist', async () => {
    mockApi({})
    renderRoutes(routes, { path: '/farmers/99', user: admin })

    expect(await screen.findByText('This farmer was not found')).toBeInTheDocument()
  })
})

describe('Farmer form', () => {
  it('asks for every required field', async () => {
    renderRoutes(routes, { path: '/farmers/new', user: admin })

    await userEvent.click(screen.getByRole('button', { name: 'Register farmer' }))

    expect(await screen.findByText('Enter the first name.')).toBeInTheDocument()
    expect(screen.getByText('Enter a phone number.')).toBeInTheDocument()
    expect(screen.getByText('Choose a gender.')).toBeInTheDocument()
  })

  it('shows the API phone error under the phone field', async () => {
    mockApi({
      'GET /api/v1/farmers/1/': { body: makeFarmer() },
      'PATCH /api/v1/farmers/1/': {
        status: 400,
        body: {
          error: {
            code: 'validation_error',
            message: 'Invalid input.',
            details: { phone_number: ['A farmer with this phone number already exists.'] },
          },
        },
      },
    })
    renderRoutes(routes, { path: '/farmers/1/edit', user: admin })

    const phone = await screen.findByLabelText(/Phone number/)
    expect(phone).toHaveValue('+2348031234567')
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('A farmer with this phone number already exists.')).toBeInTheDocument()
  })
})
