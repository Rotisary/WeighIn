import { toast } from 'sonner'

import { useDeactivateCrop, type Crop } from '@/api/crops'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { errorMessage } from '@/components/States'

export function DeactivateCropDialog({ crop, onClose }: { crop: Crop | null; onClose: () => void }) {
  const deactivate = useDeactivateCrop()

  function confirm() {
    if (!crop) {
      return
    }
    deactivate.mutate(crop.id, {
      onSuccess: () => {
        toast.success(`${crop.name} was deactivated.`)
        onClose()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <ConfirmDialog
      open={crop !== null}
      onOpenChange={(open) => !open && onClose()}
      title={crop ? `Deactivate ${crop.name}?` : 'Deactivate crop?'}
      description="It stays in delivery history and reports, but new deliveries can no longer use it. Crops are never deleted."
      confirmLabel="Deactivate crop"
      isPending={deactivate.isPending}
      onConfirm={confirm}
    />
  )
}
