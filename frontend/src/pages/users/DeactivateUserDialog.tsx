import type { User } from '@/api/auth'
import { useDeactivateUser } from '@/api/users'
import { DeactivateDialog } from '@/components/DeactivateDialog'

export function DeactivateUserDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const mutation = useDeactivateUser()
  return (
    <DeactivateDialog
      record={user ? { id: user.id, name: `${user.first_name} ${user.last_name}` } : null}
      noun="user"
      description="They can no longer sign in. Their name stays on the deliveries, weighings, inspections and payments they recorded. Accounts are never deleted."
      mutation={mutation}
      onClose={onClose}
    />
  )
}
