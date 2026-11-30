import { useState } from 'react'
import { toast } from 'sonner'

import { useReturnDelivery, type Delivery } from '@/api/deliveries'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { errorMessage } from '@/components/States'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

interface ReturnDeliveryDialogProps {
  delivery: Delivery | null
  onClose: () => void
}

export function ReturnDeliveryDialog({ delivery, onClose }: ReturnDeliveryDialogProps) {
  const returnDelivery = useReturnDelivery(delivery?.delivery_reference ?? '')
  const [remarks, setRemarks] = useState('')

  function close() {
    setRemarks('')
    onClose()
  }

  function confirm() {
    if (!delivery) {
      return
    }
    returnDelivery.mutate(remarks.trim(), {
      onSuccess: () => {
        toast.success(`${delivery.delivery_reference} was marked as returned to the farmer.`)
        close()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <ConfirmDialog
      open={delivery !== null}
      onOpenChange={(open) => !open && close()}
      title={delivery ? `Return ${delivery.delivery_reference} to the farmer?` : 'Return delivery?'}
      description={
        delivery
          ? `${delivery.farmer.full_name}'s rejected ${delivery.crop.name.toLowerCase()} will be marked Returned. This is the last step for a rejected delivery and cannot be undone.`
          : ''
      }
      confirmLabel="Mark as returned"
      tone="default"
      isPending={returnDelivery.isPending}
      onConfirm={confirm}
    >
      <div className="grid gap-2">
        <Label htmlFor="return-remarks">Remarks (optional)</Label>
        <Textarea
          id="return-remarks"
          value={remarks}
          onChange={(event) => setRemarks(event.target.value)}
          placeholder="For example: collected by the farmer at the gate"
        />
      </div>
    </ConfirmDialog>
  )
}
