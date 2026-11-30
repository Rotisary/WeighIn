import { useSearchParams } from 'react-router'

export interface ListParams<K extends string> {
  page: number
  search: string
  filters: Record<K, string>
  /** Only the values that are set, ready to send as query parameters. */
  query: Record<string, string | number>
  setPage: (page: number) => void
  setSearch: (search: string) => void
  setFilter: (key: K, value: string) => void
  clearAll: () => void
}

/**
 * List state (page, search, filters) kept in the URL, so filtered views can be
 * shared and the back button works. Changing search or a filter returns to
 * page 1.
 */
export function useListParams<K extends string>(filterKeys: readonly K[]): ListParams<K> {
  const [params, setParams] = useSearchParams()

  const page = Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1)
  const search = params.get('search') ?? ''
  const filters = Object.fromEntries(
    filterKeys.map((key) => [key, params.get(key) ?? '']),
  ) as Record<K, string>

  const query: Record<string, string | number> = {}
  if (page > 1) {
    query.page = page
  }
  if (search) {
    query.search = search
  }
  for (const key of filterKeys) {
    if (filters[key]) {
      query[key] = filters[key]
    }
  }

  function update(changes: Record<string, string>, resetPage: boolean) {
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        for (const [key, value] of Object.entries(changes)) {
          if (value) {
            next.set(key, value)
          } else {
            next.delete(key)
          }
        }
        if (resetPage) {
          next.delete('page')
        }
        return next
      },
      { replace: true },
    )
  }

  return {
    page,
    search,
    filters,
    query,
    setPage: (value) => update({ page: value > 1 ? String(value) : '' }, false),
    setSearch: (value) => update({ search: value.trim() }, true),
    setFilter: (key, value) => update({ [key]: value }, true),
    clearAll: () =>
      update(Object.fromEntries(['search', ...filterKeys].map((key) => [key, ''])), true),
  }
}

/** A page number kept in its own URL parameter (for secondary tables on a page). */
export function usePageParam(name: string): [number, (page: number) => void] {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number.parseInt(params.get(name) ?? '', 10) || 1)
  const setPage = (value: number) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        if (value > 1) {
          next.set(name, String(value))
        } else {
          next.delete(name)
        }
        return next
      },
      { replace: true },
    )
  return [page, setPage]
}
