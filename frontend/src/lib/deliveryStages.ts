import type { DeliveryStatus, StatusChange } from '@/api/deliveries'

export type StageState = 'done' | 'current' | 'pending'

export interface Stage {
  key: 'registered' | 'weighed' | 'inspected' | 'final'
  label: string
  state: StageState
  /** The status change that completed the stage, when done. */
  change?: StatusChange
}

function reached(history: StatusChange[], status: DeliveryStatus): StatusChange | undefined {
  return history.find((change) => change.to_status === status)
}

/**
 * The four processing stages shown on a delivery page, from its real status
 * history: Registered, Weighed, Inspected, then Stored (accepted produce) or
 * Returned (rejected produce).
 */
export function deliveryStages(status: DeliveryStatus, history: StatusChange[]): Stage[] {
  const registered = reached(history, 'REGISTERED')
  const weighed = reached(history, 'WEIGHED')
  const accepted = reached(history, 'ACCEPTED')
  const rejected = reached(history, 'REJECTED')
  const inspected = accepted ?? rejected
  const finished = rejected ? reached(history, 'RETURNED') : reached(history, 'STORED')

  const stateOf = (change: StatusChange | undefined, currentWhen: DeliveryStatus[]): StageState =>
    change ? 'done' : currentWhen.includes(status) ? 'current' : 'pending'

  return [
    { key: 'registered', label: 'Registered', state: registered ? 'done' : 'current', change: registered },
    { key: 'weighed', label: 'Weighed', state: stateOf(weighed, ['REGISTERED']), change: weighed },
    {
      key: 'inspected',
      label: accepted ? 'Inspected: accepted' : rejected ? 'Inspected: rejected' : 'Inspected',
      state: stateOf(inspected, ['AWAITING_INSPECTION', 'WEIGHED']),
      change: inspected,
    },
    {
      key: 'final',
      label: rejected ? 'Returned' : 'Stored',
      state: stateOf(finished, ['ACCEPTED', 'REJECTED']),
      change: finished,
    },
  ]
}
