/** DRF's paginated list envelope (project-plan section 7). */
export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

/** The backend's page size (common/pagination.py). */
export const PAGE_SIZE = 20
