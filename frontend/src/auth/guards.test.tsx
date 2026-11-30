import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { makeUser, renderRoutes } from '@/test/render'

import { RequireAuth } from './RequireAuth'
import { RequireRole } from './RequireRole'
import { getRefreshToken } from './tokens'
import { useAuth } from './useAuth'

function LoginProbe() {
  const location = useLocation()
  return <p>login page {location.search}</p>
}

function SignOutButton() {
  const { signOut } = useAuth()
  return <button onClick={() => signOut()}>Sign out</button>
}

const routes = [
  { path: '/login', element: <LoginProbe /> },
  {
    element: <RequireAuth />,
    children: [
      { path: '/', element: <SignOutButton /> },
      { path: '/settings', element: <p>settings page</p> },
      {
        element: <RequireRole roles={['ADMIN']} />,
        children: [{ path: '/users', element: <p>users page</p> }],
      },
    ],
  },
]

beforeEach(() => {
  localStorage.clear()
})

describe('RequireAuth', () => {
  it('sends a signed-out visitor to sign in, remembering the page', async () => {
    renderRoutes(routes, { path: '/settings?tab=password' })

    expect(await screen.findByText('login page ?next=%2Fsettings%3Ftab%3Dpassword')).toBeInTheDocument()
  })

  it('shows the page to a signed-in user', async () => {
    renderRoutes(routes, { path: '/settings', user: makeUser('QUALITY_INSPECTOR') })

    expect(await screen.findByText('settings page')).toBeInTheDocument()
  })
})

describe('RequireRole', () => {
  it('lets an allowed role through', async () => {
    renderRoutes(routes, { path: '/users', user: makeUser('ADMIN') })

    expect(await screen.findByText('users page')).toBeInTheDocument()
  })

  it('shows an access message to other roles', async () => {
    renderRoutes(routes, { path: '/users', user: makeUser('RECEIVING_OFFICER') })

    expect(
      await screen.findByRole('heading', { name: 'You do not have access to this page' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('users page')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Dashboard' })).toHaveAttribute('href', '/')
  })
})

describe('signOut', () => {
  it('clears the tokens and returns to sign in', async () => {
    const { queryClient } = renderRoutes(routes, { path: '/', user: makeUser('ADMIN') })

    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

    expect(await screen.findByText(/login page/)).toBeInTheDocument()
    expect(getRefreshToken()).toBeNull()
    expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined()
  })
})
