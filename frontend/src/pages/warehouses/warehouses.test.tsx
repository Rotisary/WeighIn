import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeIntake, makeWarehouse } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import WarehouseDetailPage from './WarehouseDetailPage'
import { NewWarehousePage } from './WarehouseFormPage'
import WarehouseListPage from './WarehouseListPage'

const routes = [
  { path: '/warehouses', element: <WarehouseListPage /> },
  { path: '/warehouses/new', element: <NewWarehousePage /> },
  { path: '/warehouses/:id', element: <WarehouseDetailPage /> },
]

const admin = makeUser('ADMIN')

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('Warehouses', () => {
  it('lists warehouses and sends search and status from the URL', async () => {
    const calls = mockApi({
      'GET /api/v1/warehouses/': {
        body: page([makeWarehouse(), makeWarehouse({ id: 2, name: 'Kano Annex', location: 'Kano', is_active: false })]),
      },
    })
    renderRoutes(routes, { path: '/warehouses?search=zaria&is_active=false', user: admin })

    const row = (await screen.findByRole('link', { name: 'Zaria Central Store' })).closest('tr')!
    expect(within(row).getByText('Zaria')).toBeInTheDocument()
    const annexRow = screen.getByRole('link', { name: 'Kano Annex' }).closest('tr')!
    expect(within(annexRow).getByText('Inactive')).toBeInTheDocument()
    expect(calls[0].query.get('search')).toBe('zaria')
    expect(calls[0].query.get('is_active')).toBe('false')
  })

  it('shows an invalid name error under the name field', async () => {
    mockApi({
      'POST /api/v1/warehouses/': {
        status: 400,
        body: {
          error: {
            code: 'validation_error',
            message: 'Invalid input.',
            details: { name: ['Ensure this field has no more than 150 characters.'] },
          },
        },
      },
    })
    renderRoutes(routes, { path: '/warehouses/new', user: admin })

    await userEvent.type(screen.getByLabelText(/^Name/), 'Very long name')
    await userEvent.type(screen.getByLabelText(/^Location/), 'Zaria')
    await userEvent.click(screen.getByRole('button', { name: 'Add warehouse' }))

    expect(await screen.findByText('Ensure this field has no more than 150 characters.')).toBeInTheDocument()
  })

  it('creates a warehouse and opens it', async () => {
    const saved = makeWarehouse({ id: 7, name: 'Kano Annex', location: 'Kano' })
    const calls = mockApi({
      'POST /api/v1/warehouses/': { status: 201, body: saved },
      'GET /api/v1/warehouses/7/': { body: saved },
      'GET /api/v1/warehouses/7/inventory/': { body: { warehouse: { id: 7, name: 'Kano Annex' }, items: [] } },
      'GET /api/v1/warehouses/7/intakes/': { body: page([]) },
    })
    renderRoutes(routes, { path: '/warehouses/new', user: admin })

    await userEvent.type(screen.getByLabelText(/^Name/), 'Kano Annex')
    await userEvent.type(screen.getByLabelText(/^Location/), 'Kano')
    await userEvent.click(screen.getByRole('button', { name: 'Add warehouse' }))

    expect(await screen.findByRole('heading', { name: /Kano Annex/ })).toBeInTheDocument()
    expect(calls[0].body).toEqual({ name: 'Kano Annex', location: 'Kano', description: '' })
    expect(await screen.findByText('Nothing stored yet')).toBeInTheDocument()
  })

  it('shows inventory by crop and the intake history', async () => {
    mockApi({
      'GET /api/v1/warehouses/1/': { body: makeWarehouse() },
      'GET /api/v1/warehouses/1/inventory/': {
        body: {
          warehouse: { id: 1, name: 'Zaria Central Store' },
          items: [
            { crop: { id: 1, name: 'Maize' }, total_quantity: '4500.00' },
            { crop: { id: 2, name: 'Sorghum' }, total_quantity: '1250.50' },
          ],
        },
      },
      'GET /api/v1/warehouses/1/intakes/': { body: page([makeIntake()]) },
    })
    renderRoutes(routes, { path: '/warehouses/1', user: admin })

    const inventory = await screen.findByRole('table', { name: 'Inventory by crop' })
    expect(await within(inventory).findByText('Sorghum')).toBeInTheDocument()
    expect(within(inventory).getByText('1,250.50 kg')).toBeInTheDocument()

    const history = screen.getByRole('table', { name: 'Intake history' })
    const link = await within(history).findByRole('link', { name: 'DEL-2026-00001' })
    expect(link).toHaveAttribute('href', '/deliveries/DEL-2026-00001')
    const row = link.closest('tr')!
    expect(within(row).getByText('4,500.00 kg')).toBeInTheDocument()
    expect(within(row).getByText('Samuel Ojo')).toBeInTheDocument()
  })

  it('deactivates a warehouse after confirmation', async () => {
    const calls = mockApi({
      'GET /api/v1/warehouses/1/': { body: makeWarehouse() },
      'GET /api/v1/warehouses/1/inventory/': { body: { warehouse: { id: 1, name: 'Zaria Central Store' }, items: [] } },
      'GET /api/v1/warehouses/1/intakes/': { body: page([]) },
      'POST /api/v1/warehouses/1/deactivate/': { body: makeWarehouse({ is_active: false }) },
    })
    renderRoutes(routes, { path: '/warehouses/1', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate' }))
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate warehouse' }))

    expect(await screen.findByText('Zaria Central Store was deactivated.')).toBeInTheDocument()
    expect(calls.some((call) => call.path === '/api/v1/warehouses/1/deactivate/')).toBe(true)
  })
})
