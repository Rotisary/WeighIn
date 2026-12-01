import type { User } from '@/api/auth'
import type { Delivery } from '@/api/deliveries'

export type DeliveryAction = 'weigh' | 'assess' | 'intake' | 'return'

/**
 * The workflow actions a user may start on a delivery, from its status and the
 * user's role. Presentation only: the API checks every action again
 * (project-plan decision 18).
 */
export function deliveryActions(delivery: Delivery, user: User | undefined): DeliveryAction[] {
  if (!user) {
    return []
  }
  const actions: DeliveryAction[] = []
  const isOwnDelivery = delivery.received_by.id === user.id

  if (delivery.status === 'REGISTERED' && user.role === 'RECEIVING_OFFICER' && isOwnDelivery) {
    actions.push('weigh')
  }
  if (delivery.status === 'AWAITING_INSPECTION' && user.role === 'QUALITY_INSPECTOR') {
    actions.push('assess')
  }
  if (delivery.status === 'ACCEPTED' && (user.role === 'ADMIN' || user.role === 'RECEIVING_OFFICER')) {
    actions.push('intake')
  }
  if (delivery.status === 'REJECTED' && (user.role === 'ADMIN' || user.role === 'RECEIVING_OFFICER')) {
    actions.push('return')
  }
  return actions
}
