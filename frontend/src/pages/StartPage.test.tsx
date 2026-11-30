import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/queryClient'

import StartPage from './StartPage'

function renderStartPage() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <StartPage />
      <Toaster />
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('StartPage', () => {
  it('shows the brand and the connection check', () => {
    renderStartPage()

    expect(screen.getByRole('heading', { name: 'WeighIn' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check API connection' })).toBeEnabled()
  })

  it('reports a reachable API when Django answers 401', async () => {
    const body = { error: { code: 'not_authenticated', message: 'Not signed in.', details: {} } }
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status: 401 }))),
    )
    renderStartPage()

    await userEvent.click(screen.getByRole('button', { name: 'Check API connection' }))

    expect(await screen.findByText('API reachable. You are not signed in.')).toBeInTheDocument()
  })

  it('reports a stopped backend when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
    renderStartPage()

    await userEvent.click(screen.getByRole('button', { name: 'Check API connection' }))

    expect(
      await screen.findByText('The API is not responding. Is the backend running on port 8000?'),
    ).toBeInTheDocument()
  })
})
