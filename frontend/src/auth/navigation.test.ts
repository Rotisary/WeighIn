import { Boxes, Truck, Users } from 'lucide-react'
import { describe, expect, it } from 'vitest'

import { NAVIGATION, navigationFor, type NavSection } from './navigation'

const SAMPLE: NavSection[] = [
  {
    label: 'Procurement',
    items: [
      { label: 'Farmers', path: '/farmers', icon: Users, roles: ['ADMIN', 'RECEIVING_OFFICER'] },
      {
        label: 'Deliveries',
        path: '/deliveries',
        icon: Truck,
        roles: ['ADMIN', 'RECEIVING_OFFICER', 'QUALITY_INSPECTOR'],
      },
    ],
  },
  {
    label: 'Warehouse',
    items: [{ label: 'Inventory', path: '/inventory', icon: Boxes, roles: ['ADMIN'] }],
  },
]

function labels(sections: NavSection[]) {
  return sections.map((section) => `${section.label}: ${section.items.map((i) => i.label).join(', ')}`)
}

describe('navigationFor', () => {
  it('gives every role the current Dashboard and Settings items', () => {
    for (const role of ['ADMIN', 'RECEIVING_OFFICER', 'QUALITY_INSPECTOR'] as const) {
      expect(labels(navigationFor(role))).toEqual(['Overview: Dashboard', 'System: Settings'])
    }
    expect(NAVIGATION.map((section) => section.label)).toEqual(['Overview', 'System'])
  })

  it('keeps only the items a role may use', () => {
    expect(labels(navigationFor('ADMIN', SAMPLE))).toEqual([
      'Procurement: Farmers, Deliveries',
      'Warehouse: Inventory',
    ])
    expect(labels(navigationFor('RECEIVING_OFFICER', SAMPLE))).toEqual([
      'Procurement: Farmers, Deliveries',
    ])
  })

  it('drops a section with nothing left in it', () => {
    expect(labels(navigationFor('QUALITY_INSPECTOR', SAMPLE))).toEqual(['Procurement: Deliveries'])
  })
})
