import { describe, expect, it } from 'vitest'

import { safeNextPath } from './redirect'

describe('safeNextPath', () => {
  it('keeps same-site paths', () => {
    expect(safeNextPath('/settings?tab=password')).toBe('/settings?tab=password')
  })

  it('ignores missing, external and protocol-relative targets', () => {
    expect(safeNextPath(null)).toBe('/')
    expect(safeNextPath('https://evil.example')).toBe('/')
    expect(safeNextPath('//evil.example')).toBe('/')
    expect(safeNextPath('/login')).toBe('/')
  })
})
