import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeCrop } from '@/test/fixtures'
import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import CropDetailPage from './CropDetailPage'
import { NewCropPage } from './CropFormPage'
import CropListPage from './CropListPage'

const routes = [
  { path: '/crops', element: <CropListPage /> },
  { path: '/crops/new', element: <NewCropPage /> },
  { path: '/crops/:id', element: <CropDetailPage /> },
]

const admin = makeUser('ADMIN')

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('Crop types', () => {
  it('lists crops with category, unit and status', async () => {
    mockApi({
      'GET /api/v1/crops/': {
        body: page([makeCrop(), makeCrop({ id: 2, name: 'Millet', is_active: false })]),
      },
    })
    renderRoutes(routes, { path: '/crops', user: admin })

    const row = (await screen.findByRole('link', { name: 'Maize' })).closest('tr')!
    expect(within(row).getByText('Cereal')).toBeInTheDocument()
    expect(within(row).getByText('Kilogram (kg)')).toBeInTheDocument()
    const milletRow = screen.getByRole('link', { name: 'Millet' }).closest('tr')!
    expect(within(milletRow).getByText('Inactive')).toBeInTheDocument()
  })

  it('shows a duplicate name error under the name field', async () => {
    mockApi({
      'POST /api/v1/crops/': {
        status: 400,
        body: {
          error: {
            code: 'validation_error',
            message: 'Invalid input.',
            details: { name: ['A crop with this name already exists.'] },
          },
        },
      },
    })
    renderRoutes(routes, { path: '/crops/new', user: admin })

    await userEvent.type(screen.getByLabelText(/^Name/), 'maize')
    await userEvent.type(screen.getByLabelText(/^Category/), 'Cereal')
    await userEvent.click(screen.getByRole('button', { name: 'Add crop type' }))

    expect(await screen.findByText('A crop with this name already exists.')).toBeInTheDocument()
  })

  it('creates a crop and opens it', async () => {
    const calls = mockApi({
      'POST /api/v1/crops/': { status: 201, body: makeCrop({ id: 7, name: 'Sesame', category: 'Oilseed' }) },
      'GET /api/v1/crops/7/': { body: makeCrop({ id: 7, name: 'Sesame', category: 'Oilseed' }) },
    })
    renderRoutes(routes, { path: '/crops/new', user: admin })

    await userEvent.type(screen.getByLabelText(/^Name/), 'Sesame')
    await userEvent.type(screen.getByLabelText(/^Category/), 'Oilseed')
    await userEvent.click(screen.getByRole('button', { name: 'Add crop type' }))

    expect(await screen.findByRole('heading', { name: /Sesame/ })).toBeInTheDocument()
    expect(calls[0].body).toEqual({ name: 'Sesame', category: 'Oilseed', description: '' })
  })

  it('deactivates a crop after confirmation', async () => {
    const calls = mockApi({
      'GET /api/v1/crops/1/': { body: makeCrop() },
      'POST /api/v1/crops/1/deactivate/': { body: makeCrop({ is_active: false }) },
    })
    renderRoutes(routes, { path: '/crops/1', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Deactivate' }))
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate crop' }))

    expect(await screen.findByText('Maize was deactivated.')).toBeInTheDocument()
    expect(calls.some((call) => call.path === '/api/v1/crops/1/deactivate/')).toBe(true)
  })
})
