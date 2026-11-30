import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'

import { useListParams } from './useListParams'

function setup(path: string) {
  let router: ReturnType<typeof createMemoryRouter> | undefined
  const wrapper = ({ children }: { children: ReactNode }) => {
    router ??= createMemoryRouter([{ path: '/farmers', element: children }], {
      initialEntries: [path],
    })
    return <RouterProvider router={router} />
  }
  const hook = renderHook(() => useListParams(['state', 'gender'] as const), { wrapper })
  return { hook, search: () => router!.state.location.search }
}

describe('useListParams', () => {
  it('reads page, search and filters from the URL', () => {
    const { hook } = setup('/farmers?page=3&search=okafor&state=Kaduna')

    expect(hook.result.current.page).toBe(3)
    expect(hook.result.current.search).toBe('okafor')
    expect(hook.result.current.filters).toEqual({ state: 'Kaduna', gender: '' })
    expect(hook.result.current.query).toEqual({ page: 3, search: 'okafor', state: 'Kaduna' })
  })

  it('goes back to page 1 when a filter changes', () => {
    const { hook, search } = setup('/farmers?page=3&state=Kaduna')

    act(() => hook.result.current.setFilter('gender', 'FEMALE'))

    expect(search()).toBe('?state=Kaduna&gender=FEMALE')
  })

  it('keeps filters when the page changes', () => {
    const { hook, search } = setup('/farmers?state=Kaduna')

    act(() => hook.result.current.setPage(2))

    expect(search()).toBe('?state=Kaduna&page=2')
  })

  it('clears search and every filter', () => {
    const { hook, search } = setup('/farmers?page=2&search=x&state=Kaduna&gender=MALE')

    act(() => hook.result.current.clearAll())

    expect(search()).toBe('')
  })

  it('treats a bad page number as page 1', () => {
    const { hook } = setup('/farmers?page=abc')

    expect(hook.result.current.page).toBe(1)
  })
})
