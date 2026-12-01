import { ClipboardCheck, PackagePlus, Scale, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import type { Delivery } from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import { deliveryActions } from '@/lib/deliveryActions'

import { ReturnDeliveryDialog } from './ReturnDeliveryDialog'

/** The workflow buttons a delivery page offers for its status and the user's role. */
export function DeliveryActionButtons({ delivery }: { delivery: Delivery }) {
  const { user } = useAuth()
  const [returning, setReturning] = useState(false)
  const actions = deliveryActions(delivery, user)
  const reference = delivery.delivery_reference

  return (
    <>
      {actions.includes('weigh') ? (
        <Button asChild>
          <Link to={`/deliveries/${reference}/weighing`}>
            <Scale aria-hidden="true" />
            Record weighing
          </Link>
        </Button>
      ) : null}
      {actions.includes('assess') ? (
        <Button asChild>
          <Link to={`/deliveries/${reference}/assess`}>
            <ClipboardCheck aria-hidden="true" />
            Assess quality
          </Link>
        </Button>
      ) : null}
      {actions.includes('intake') ? (
        <Button asChild>
          <Link to={`/deliveries/${reference}/intake`}>
            <PackagePlus aria-hidden="true" />
            Record warehouse intake
          </Link>
        </Button>
      ) : null}
      {actions.includes('return') ? (
        <Button onClick={() => setReturning(true)}>
          <Undo2 aria-hidden="true" />
          Return to farmer
        </Button>
      ) : null}
      <ReturnDeliveryDialog delivery={returning ? delivery : null} onClose={() => setReturning(false)} />
    </>
  )
}
