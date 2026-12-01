import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeCrop, makeWarehouse } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import InventoryPage from './InventoryPage'

const routes = [{ path: '/inventory', element: <InventoryPage /> }]
const admin = makeUser('ADMIN')

function line(warehouse: [number, string], crop: [number, string], quantity: string) {
  return {
    warehouse: { id: warehouse[0], name: warehouse[1] },
    crop: { id: crop[0], name: crop[1], default_unit: 'KG' },
    total_quantity: quantity,
  }
}

const lookups = {
  'GET /api/v1/warehouses/': { body: page([makeWarehouse(), makeWarehouse({ id: 2, name: 'Kano Annex' })]) },
  'GET /api/v1/crops/': { body: page([makeCrop(), makeCrop({ id: 2, name: 'Sorghum' })]) },
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('InventoryPage', () => {
  it('groups stock by crop with each warehouse quantity', async () => {
    mockApi({
      ...lookups,
      'GET /api/v1/reports/inventory/': {
        body: [
          line([2, 'Kano Annex'], [2, 'Sorghum'], '800.00'),
          line([2, 'Kano Annex'], [1, 'Maize'], '1200.00'),
          line([1, 'Zaria Central Store'], [1, 'Maize'], '4500.00'),
        ],
      },
    })
    renderRoutes(routes, { path: '/inventory', user: admin })

    const maize = await screen.findByRole('table', { name: 'Maize stock' })
    const maizeRows = within(maize).getAllByRole('row').slice(1)
    expect(maizeRows.map((row) => row.textContent)).toEqual([
      'Kano Annex1,200.00 kg',
      'Zaria Central Store4,500.00 kg',
    ])
    const sorghum = screen.getByRole('table', { name: 'Sorghum stock' })
    expect(within(sorghum).getByText('800.00 kg')).toBeInTheDocument()
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Maize', 'Sorghum'])
  })

  it('sends the warehouse and crop filters from the URL', async () => {
    const calls = mockApi({ ...lookups, 'GET /api/v1/reports/inventory/': { body: [] } })
    renderRoutes(routes, { path: '/inventory?warehouse=2&crop=1', user: admin })

    expect(await screen.findByText('Nothing stored matches these filters')).toBeInTheDocument()
    const report = calls.find((call) => call.path === '/api/v1/reports/inventory/')!
    expect(report.query.get('warehouse')).toBe('2')
    expect(report.query.get('crop')).toBe('1')
    expect(await screen.findByText('Warehouse: Kano Annex')).toBeInTheDocument()
  })

  it('shows an error with retry when the report fails', async () => {
    mockApi({
      ...lookups,
      'GET /api/v1/reports/inventory/': {
        status: 403,
        body: { error: { code: 'permission_denied', message: 'Only administrators can do this.', details: {} } },
      },
    })
    renderRoutes(routes, { path: '/inventory', user: admin })

    expect(await screen.findByRole('alert')).toHaveTextContent('Only administrators can do this.')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  })
})
