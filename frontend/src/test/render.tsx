import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter, Outlet, RouterProvider, type RouteObject } from 'react-router'

import type { User } from '@/api/auth'
import { AuthProvider } from '@/auth/AuthProvider'
import type { Role } from '@/auth/roles'
import { setTokens } from '@/auth/tokens'
import { CURRENT_USER_KEY } from '@/auth/useAuth'
import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/queryClient'

export function makeUser(role: Role, overrides: Partial<User> = {}): User {
  return {
    id: 1,
    email: 'ngozi@example.com',
    first_name: 'Ngozi',
    last_name: 'Adeyemi',
    role,
    is_active: true,
    created_at: '2026-01-15T09:00:00Z',
    updated_at: '2026-01-15T09:00:00Z',
    ...overrides,
  }
}

interface RenderRoutesOptions {
  path?: string
  /** Signs this user in (tokens plus a cached ["auth", "me"] answer). */
  user?: User
}

/** Renders routes the way the app does: query client, auth provider, toasts. */
export function renderRoutes(routes: RouteObject[], { path = '/', user }: RenderRoutesOptions = {}) {
  const queryClient = createQueryClient()
  if (user) {
    setTokens({ access: 'test-access', refresh: 'test-refresh' })
    queryClient.setQueryData(CURRENT_USER_KEY, user)
  }
  const router = createMemoryRouter(
    [
      {
        element: (
          <AuthProvider>
            <Outlet />
          </AuthProvider>
        ),
        children: routes,
      },
    ],
    { initialEntries: [path] },
  )
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
  return { ...result, router, queryClient }
}
