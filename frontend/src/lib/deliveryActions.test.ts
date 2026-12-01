import { describe, expect, it } from 'vitest'

import type { DeliveryStatus } from '@/api/deliveries'
import { makeDelivery } from '@/test/fixtures'
import { makeUser } from '@/test/render'

import { deliveryActions } from './deliveryActions'

const officer = makeUser('RECEIVING_OFFICER', { id: 2 })
const otherOfficer = makeUser('RECEIVING_OFFICER', { id: 9 })
const inspector = makeUser('QUALITY_INSPECTOR', { id: 4 })
const admin = makeUser('ADMIN', { id: 1 })

function actionsFor(status: DeliveryStatus, user = officer) {
  return deliveryActions(makeDelivery({ status, received_by: { id: 2, full_name: 'Samuel Ojo' } }), user)
}

describe('deliveryActions', () => {
  it('lets the officer who registered a delivery weigh it', () => {
    expect(actionsFor('REGISTERED')).toEqual(['weigh'])
    expect(actionsFor('REGISTERED', otherOfficer)).toEqual([])
    expect(actionsFor('REGISTERED', admin)).toEqual([])
  })

  it('lets inspectors assess deliveries awaiting inspection', () => {
    expect(actionsFor('AWAITING_INSPECTION', inspector)).toEqual(['assess'])
    expect(actionsFor('AWAITING_INSPECTION', admin)).toEqual([])
    expect(actionsFor('AWAITING_INSPECTION')).toEqual([])
  })

  it('lets admins and officers return rejected produce', () => {
    expect(actionsFor('REJECTED', admin)).toEqual(['return'])
    expect(actionsFor('REJECTED')).toEqual(['return'])
    expect(actionsFor('REJECTED', inspector)).toEqual([])
  })

  it('lets admins and any receiving officer store accepted produce', () => {
    expect(actionsFor('ACCEPTED', admin)).toEqual(['intake'])
    expect(actionsFor('ACCEPTED', otherOfficer)).toEqual(['intake'])
    expect(actionsFor('ACCEPTED', inspector)).toEqual([])
  })

  it('offers nothing once a delivery is stored or returned', () => {
    for (const status of ['STORED', 'RETURNED'] as const) {
      expect(actionsFor(status, admin)).toEqual([])
      expect(actionsFor(status, inspector)).toEqual([])
    }
  })

  it('offers nothing without a user', () => {
    expect(deliveryActions(makeDelivery(), undefined)).toEqual([])
  })
})
