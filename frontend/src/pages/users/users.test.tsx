import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mockApi, page } from '@/test/mockApi'
import { makeUser, renderRoutes } from '@/test/render'

import { EditUserPage, NewUserPage } from './UserFormPage'
import UserListPage from './UserListPage'

const routes = [
  { path: '/users', element: <UserListPage /> },
  { path: '/users/new', element: <NewUserPage /> },
  { path: '/users/:id/edit', element: <EditUserPage /> },
]

const admin = makeUser('ADMIN', { id: 1 })
const officer = makeUser('RECEIVING_OFFICER', {
  id: 2,
  email: 'samuel@example.com',
  first_name: 'Samuel',
  last_name: 'Ojo',
})

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('UserListPage', () => {
  it('lists users with email, role and status', async () => {
    mockApi({
      'GET /api/v1/users/': {
        body: page([admin, officer, makeUser('QUALITY_INSPECTOR', { id: 3, first_name: 'Musa', last_name: 'Ibrahim', is_active: false })]),
      },
    })
    renderRoutes(routes, { path: '/users', user: admin })

    const link = await screen.findByRole('link', { name: 'Samuel Ojo' })
    expect(link).toHaveAttribute('href', '/users/2/edit')
    const row = link.closest('tr')!
    expect(within(row).getByText('samuel@example.com')).toBeInTheDocument()
    expect(within(row).getByText('Receiving officer')).toBeInTheDocument()
    expect(within(row).getByText('Active')).toBeInTheDocument()
    const inspectorRow = screen.getByRole('link', { name: 'Musa Ibrahim' }).closest('tr')!
    expect(within(inspectorRow).getByText('Quality inspector')).toBeInTheDocument()
    expect(within(inspectorRow).getByText('Inactive')).toBeInTheDocument()
    const myRow = screen.getByRole('link', { name: 'Ngozi Adeyemi' }).closest('tr')!
    expect(within(myRow).getByText('You')).toBeInTheDocument()
  })

  it('sends search, role and status from the URL', async () => {
    const calls = mockApi({ 'GET /api/v1/users/': { body: page([]) } })
    renderRoutes(routes, { path: '/users?search=ojo&role=RECEIVING_OFFICER&is_active=true', user: admin })

    expect(await screen.findByText('No users match these filters')).toBeInTheDocument()
    expect(calls[0].query.get('search')).toBe('ojo')
    expect(calls[0].query.get('role')).toBe('RECEIVING_OFFICER')
    expect(calls[0].query.get('is_active')).toBe('true')
    expect(screen.getByText('Role: Receiving officer')).toBeInTheDocument()
  })

  it('deactivates another user after confirmation', async () => {
    const calls = mockApi({
      'GET /api/v1/users/': { body: page([admin, officer]) },
      'POST /api/v1/users/2/deactivate/': { body: { ...officer, is_active: false } },
    })
    renderRoutes(routes, { path: '/users', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Samuel Ojo' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Deactivate' }))
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate user' }))

    expect(await screen.findByText('Samuel Ojo was deactivated.')).toBeInTheDocument()
    expect(calls.some((call) => call.path === '/api/v1/users/2/deactivate/')).toBe(true)
  })

  it('does not offer deactivating your own account', async () => {
    mockApi({ 'GET /api/v1/users/': { body: page([admin]) } })
    renderRoutes(routes, { path: '/users', user: admin })

    await userEvent.click(await screen.findByRole('button', { name: 'Actions for Ngozi Adeyemi' }))
    expect(await screen.findByRole('menuitem', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem', { name: 'Deactivate' })).not.toBeInTheDocument()
  })
})

function validationError(details: Record<string, string[]>) {
  return { status: 400, body: { error: { code: 'validation_error', message: 'Invalid input.', details } } }
}

async function fillNewUser() {
  await userEvent.type(screen.getByLabelText(/^First name/), 'Amina')
  await userEvent.type(screen.getByLabelText(/^Last name/), 'Yusuf')
  await userEvent.type(screen.getByLabelText(/^Email/), 'amina@example.com')
  await userEvent.click(screen.getByRole('combobox', { name: /Role/ }))
  await userEvent.click(await screen.findByRole('option', { name: 'Receiving officer' }))
  await userEvent.type(screen.getByLabelText(/^Initial password/), 'Harvest-Gate-2026')
}

describe('User forms', () => {
  it('creates a user with a role and initial password', async () => {
    const created = makeUser('RECEIVING_OFFICER', { id: 9, email: 'amina@example.com', first_name: 'Amina', last_name: 'Yusuf' })
    const calls = mockApi({
      'POST /api/v1/users/': { status: 201, body: created },
      'GET /api/v1/users/': { body: page([admin, created]) },
    })
    renderRoutes(routes, { path: '/users/new', user: admin })

    await fillNewUser()
    await userEvent.click(screen.getByRole('button', { name: 'Add user' }))

    expect(await screen.findByText('Amina Yusuf was added as Receiving officer.')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      first_name: 'Amina',
      last_name: 'Yusuf',
      email: 'amina@example.com',
      role: 'RECEIVING_OFFICER',
      password: 'Harvest-Gate-2026',
    })
    expect(await screen.findByRole('link', { name: 'Amina Yusuf' })).toBeInTheDocument()
  }, 15000)

  it('shows duplicate email and password rule errors under their fields', async () => {
    mockApi({
      'POST /api/v1/users/': validationError({
        email: ['A user with this email already exists.'],
        password: ['This password is too common.'],
      }),
    })
    renderRoutes(routes, { path: '/users/new', user: admin })

    await fillNewUser()
    await userEvent.click(screen.getByRole('button', { name: 'Add user' }))

    expect(await screen.findByText('A user with this email already exists.')).toBeInTheDocument()
    expect(screen.getByText('This password is too common.')).toBeInTheDocument()
    expect(screen.getByLabelText(/^Email/)).toHaveAttribute('aria-invalid', 'true')
  }, 15000)

  it('requires every field before sending', async () => {
    const calls = mockApi({})
    renderRoutes(routes, { path: '/users/new', user: admin })

    await userEvent.click(screen.getByRole('button', { name: 'Add user' }))

    expect(await screen.findByText('Choose a role.')).toBeInTheDocument()
    expect(screen.getByText('Enter an initial password.')).toBeInTheDocument()
    expect(calls.some((call) => call.method === 'POST')).toBe(false)
  })

  it('changes a user role with a PATCH', async () => {
    const calls = mockApi({
      'GET /api/v1/users/2/': { body: officer },
      'PATCH /api/v1/users/2/': { body: { ...officer, role: 'QUALITY_INSPECTOR' } },
      'GET /api/v1/users/': { body: page([admin, officer]) },
    })
    renderRoutes(routes, { path: '/users/2/edit', user: admin })

    expect(await screen.findByRole('heading', { name: /Edit Samuel Ojo/ })).toBeInTheDocument()
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('combobox', { name: /Role/ }))
    await userEvent.click(await screen.findByRole('option', { name: 'Quality inspector' }))
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('Samuel Ojo was saved.')).toBeInTheDocument()
    expect(calls.find((call) => call.method === 'PATCH')?.body).toEqual({
      first_name: 'Samuel',
      last_name: 'Ojo',
      email: 'samuel@example.com',
      role: 'QUALITY_INSPECTOR',
    })
  }, 15000)

  it('locks the role and hides deactivation on your own account', async () => {
    mockApi({ 'GET /api/v1/users/1/': { body: admin } })
    renderRoutes(routes, { path: '/users/1/edit', user: admin })

    expect(await screen.findByText('Another administrator must change your own role.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: /Role/ })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Deactivate' })).not.toBeInTheDocument()
  })
})
