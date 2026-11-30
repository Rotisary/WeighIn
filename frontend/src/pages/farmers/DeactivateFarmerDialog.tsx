import { toast } from 'sonner'

import { useDeactivateFarmer, type Farmer } from '@/api/farmers'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { errorMessage } from '@/components/States'

interface DeactivateFarmerDialogProps {
  farmer: Farmer | null
  onClose: () => void
}

export function DeactivateFarmerDialog({ farmer, onClose }: DeactivateFarmerDialogProps) {
  const deactivate = useDeactivateFarmer()

  function confirm() {
    if (!farmer) {
      return
    }
    deactivate.mutate(farmer.id, {
      onSuccess: () => {
        toast.success(`${farmer.full_name} was deactivated.`)
        onClose()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <ConfirmDialog
      open={farmer !== null}
      onOpenChange={(open) => !open && onClose()}
      title={farmer ? `Deactivate ${farmer.full_name}?` : 'Deactivate farmer?'}
      description="They stay in delivery history, reports and filters, but no new deliveries can be registered for them. Farmers are never deleted."
      confirmLabel="Deactivate farmer"
      isPending={deactivate.isPending}
      onConfirm={confirm}
    />
  )
}
