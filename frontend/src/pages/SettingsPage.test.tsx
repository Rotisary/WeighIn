import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeUser, renderRoutes } from '@/test/render'

import SettingsPage from './SettingsPage'

const routes = [{ path: '/settings', element: <SettingsPage /> }]

async function fillPasswords(current: string, next: string, confirm: string) {
  await userEvent.type(screen.getByLabelText(/^Current password/), current)
  await userEvent.type(screen.getByLabelText(/^New password/), next)
  await userEvent.type(screen.getByLabelText(/^Confirm new password/), confirm)
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SettingsPage', () => {
  it('shows the signed-in profile', () => {
    renderRoutes(routes, {
      path: '/settings',
      user: makeUser('RECEIVING_OFFICER', { first_name: 'Samuel', last_name: 'Ojo' }),
    })

    expect(screen.getByRole('heading', { name: 'Samuel Ojo' })).toBeInTheDocument()
    expect(screen.getByText('Receiving officer')).toBeInTheDocument()
    expect(screen.getByText('15 Jan 2026')).toBeInTheDocument()
  })

  it('requires the new passwords to match', async () => {
    renderRoutes(routes, { path: '/settings', user: makeUser('ADMIN') })

    await fillPasswords('old-secret', 'New-Secret-2026', 'Different-2026')

    expect(await screen.findByText('The new passwords do not match.')).toBeInTheDocument()
  })

  it('shows the API error under the current password', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify({
              error: {
                code: 'validation_error',
                message: 'Invalid input.',
                details: { current_password: ['Current password is incorrect.'] },
              },
            }),
            { status: 400 },
          ),
        ),
      ),
    )
    renderRoutes(routes, { path: '/settings', user: makeUser('ADMIN') })

    await fillPasswords('wrong', 'New-Secret-2026', 'New-Secret-2026')

    expect(await screen.findByText('Current password is incorrect.')).toBeInTheDocument()
  })

  it('confirms a changed password and clears the form', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(null, { status: 204 }))))
    renderRoutes(routes, { path: '/settings', user: makeUser('ADMIN') })

    await fillPasswords('old-secret', 'New-Secret-2026', 'New-Secret-2026')

    expect(await screen.findByText('Password changed.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Current password/)).toHaveValue('')
  })
})
