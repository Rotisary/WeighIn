import { useDeactivateWarehouse, type Warehouse } from '@/api/warehouses'
import { DeactivateDialog } from '@/components/DeactivateDialog'

export function DeactivateWarehouseDialog({
  warehouse,
  onClose,
}: {
  warehouse: Warehouse | null
  onClose: () => void
}) {
  const mutation = useDeactivateWarehouse()
  return (
    <DeactivateDialog
      record={warehouse ? { id: warehouse.id, name: warehouse.name } : null}
      noun="warehouse"
      description="Its intake history and stored produce stay in inventory reports, but new intakes can no longer use it. Warehouses are never deleted."
      mutation={mutation}
      onClose={onClose}
    />
  )
}
