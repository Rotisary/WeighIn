import { toast } from 'sonner'

import { useMarkPaid, type Payment } from '@/api/payments'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { errorMessage } from '@/components/States'
import { formatNaira } from '@/lib/format'

/** Confirms that a pending payment was made outside WeighIn, then records it. */
export function MarkPaidDialog({ payment, onClose }: { payment: Payment | null; onClose: () => void }) {
  const markPaid = useMarkPaid()

  function confirm() {
    if (!payment) {
      return
    }
    markPaid.mutate(payment.payment_reference, {
      onSuccess: () => {
        toast.success(`${payment.payment_reference} was marked as paid.`)
        onClose()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <ConfirmDialog
      open={payment !== null}
      onOpenChange={(open) => !open && onClose()}
      title={payment ? `Mark ${payment.payment_reference} as paid?` : 'Mark payment as paid?'}
      description={
        payment
          ? `This records that ${payment.farmer.full_name} was paid ${formatNaira(payment.total_amount)} outside WeighIn. The payment date is set to today and cannot be changed.`
          : ''
      }
      confirmLabel="Mark as paid"
      tone="default"
      isPending={markPaid.isPending}
      onConfirm={confirm}
    />
  )
}
