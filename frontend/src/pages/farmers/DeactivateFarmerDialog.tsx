import { useDeactivateFarmer, type Farmer } from '@/api/farmers'
import { DeactivateDialog } from '@/components/DeactivateDialog'

export function DeactivateFarmerDialog({ farmer, onClose }: { farmer: Farmer | null; onClose: () => void }) {
  const mutation = useDeactivateFarmer()
  return (
    <DeactivateDialog
      record={farmer ? { id: farmer.id, name: farmer.full_name } : null}
      noun="farmer"
      description="They stay in delivery history, reports and filters, but no new deliveries can be registered for them. Farmers are never deleted."
      mutation={mutation}
      onClose={onClose}
    />
  )
}
