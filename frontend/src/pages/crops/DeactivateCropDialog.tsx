import { useDeactivateCrop, type Crop } from '@/api/crops'
import { DeactivateDialog } from '@/components/DeactivateDialog'

export function DeactivateCropDialog({ crop, onClose }: { crop: Crop | null; onClose: () => void }) {
  const mutation = useDeactivateCrop()
  return (
    <DeactivateDialog
      record={crop ? { id: crop.id, name: crop.name } : null}
      noun="crop"
      description="It stays in delivery history and reports, but new deliveries can no longer use it. Crops are never deleted."
      mutation={mutation}
      onClose={onClose}
    />
  )
}
