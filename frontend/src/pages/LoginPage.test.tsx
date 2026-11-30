import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { makeUser, renderRoutes } from '@/test/render'

import LoginPage from './LoginPage'

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/', element: <p>home page</p> },
  { path: '/settings', element: <p>settings page</p> },
]

function json(status: number, body: unknown) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }))
}

function mockApi(loginResponse: () => Promise<Response>) {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => {
      if (url === '/api/v1/auth/login/') {
        return loginResponse()
      }
      if (url === '/api/v1/auth/me/') {
        return json(200, makeUser('ADMIN'))
      }
      return json(404, { error: { code: 'not_found', message: 'Not found.', details: {} } })
    }),
  )
}

async function fillAndSubmit(email: string, password: string) {
  if (email) {
    await userEvent.type(screen.getByLabelText(/Email/), email)
  }
  if (password) {
    await userEvent.type(screen.getByLabelText(/Password/), password)
  }
  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LoginPage', () => {
  it('asks for both fields', async () => {
    renderRoutes(routes, { path: '/login' })

    await fillAndSubmit('', '')

    expect(await screen.findByText('Enter your email address.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
  })

  it('checks the email format', async () => {
    renderRoutes(routes, { path: '/login' })

    await fillAndSubmit('not-an-email', 'secret')

    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
  })

  it('explains a rejected sign-in', async () => {
    mockApi(() =>
      json(401, {
        error: {
          code: 'no_active_account',
          message: 'No active account found with the given credentials',
          details: {},
        },
      }),
    )
    renderRoutes(routes, { path: '/login' })

    await fillAndSubmit('admin@example.com', 'wrong')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Email or password is incorrect, or the account is deactivated.',
    )
  })

  it('shows API field errors under the field', async () => {
    mockApi(() =>
      json(400, {
        error: {
          code: 'validation_error',
          message: 'Invalid input.',
          details: { email: ['Enter a valid email address on our side.'] },
        },
      }),
    )
    renderRoutes(routes, { path: '/login' })

    await fillAndSubmit('admin@example.com', 'secret')

    expect(await screen.findByText('Enter a valid email address on our side.')).toBeInTheDocument()
  })

  it('signs in and continues to the requested page', async () => {
    mockApi(() => json(200, { access: 'a', refresh: 'r' }))
    renderRoutes(routes, { path: '/login?next=%2Fsettings' })

    await fillAndSubmit('admin@example.com', 'secret')

    expect(await screen.findByText('settings page')).toBeInTheDocument()
    expect(localStorage.getItem('weighin.refreshToken')).toBe('r')
  })

  it('says when the session expired', () => {
    renderRoutes(routes, { path: '/login?reason=expired' })

    expect(screen.getByText('Your session expired. Sign in again.')).toBeInTheDocument()
  })
})
