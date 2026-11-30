import { describe, expect, it } from 'vitest'

import type { DeliveryStatus, StatusChange } from '@/api/deliveries'

import { deliveryStages } from './deliveryStages'

function history(...statuses: DeliveryStatus[]): StatusChange[] {
  return statuses.map((to_status, index) => ({
    from_status: index === 0 ? null : statuses[index - 1],
    to_status,
    changed_by: { id: 1, full_name: 'Samuel Ojo' },
    changed_at: `2026-11-29T0${index + 8}:00:00Z`,
    note: '',
  })) as StatusChange[]
}

function summary(status: DeliveryStatus, statuses: DeliveryStatus[]) {
  return deliveryStages(status, history(...statuses)).map((stage) => `${stage.label}:${stage.state}`)
}

describe('deliveryStages', () => {
  it('starts a registered delivery at weighing', () => {
    expect(summary('REGISTERED', ['REGISTERED'])).toEqual([
      'Registered:done',
      'Weighed:current',
      'Inspected:pending',
      'Stored:pending',
    ])
  })

  it('waits for inspection after weighing', () => {
    expect(summary('AWAITING_INSPECTION', ['REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION'])).toEqual([
      'Registered:done',
      'Weighed:done',
      'Inspected:current',
      'Stored:pending',
    ])
  })

  it('moves an accepted delivery towards storage', () => {
    expect(summary('ACCEPTED', ['REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'ACCEPTED'])).toEqual([
      'Registered:done',
      'Weighed:done',
      'Inspected: accepted:done',
      'Stored:current',
    ])
  })

  it('completes a stored delivery and keeps who and when', () => {
    const stages = deliveryStages(
      'STORED',
      history('REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'ACCEPTED', 'STORED'),
    )
    expect(stages.every((stage) => stage.state === 'done')).toBe(true)
    expect(stages[3].change?.changed_at).toBe('2026-11-29T012:00:00Z')
    expect(stages[0].change?.changed_by.full_name).toBe('Samuel Ojo')
  })

  it('sends a rejected delivery towards return', () => {
    expect(summary('REJECTED', ['REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'REJECTED'])).toEqual([
      'Registered:done',
      'Weighed:done',
      'Inspected: rejected:done',
      'Returned:current',
    ])
    expect(
      summary('RETURNED', ['REGISTERED', 'WEIGHED', 'AWAITING_INSPECTION', 'REJECTED', 'RETURNED']),
    ).toEqual(['Registered:done', 'Weighed:done', 'Inspected: rejected:done', 'Returned:done'])
  })
})
