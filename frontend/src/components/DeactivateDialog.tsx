import type { UseMutationResult } from '@tanstack/react-query'
import { toast } from 'sonner'

import { ConfirmDialog } from './ConfirmDialog'
import { errorMessage } from './States'

interface DeactivateDialogProps<T> {
  /** The record to deactivate, or null when the dialog is closed. */
  record: { id: number; name: string } | null
  /** Lower-case noun for the button, for example "farmer". */
  noun: string
  /** What deactivating means for this kind of record. */
  description: string
  mutation: UseMutationResult<T, Error, number>
  onClose: () => void
}

/** Confirms and runs a deactivation (records are never deleted). */
export function DeactivateDialog<T>({ record, noun, description, mutation, onClose }: DeactivateDialogProps<T>) {
  function confirm() {
    if (!record) {
      return
    }
    mutation.mutate(record.id, {
      onSuccess: () => {
        toast.success(`${record.name} was deactivated.`)
        onClose()
      },
      onError: (error) => toast.error(errorMessage(error)),
    })
  }

  return (
    <ConfirmDialog
      open={record !== null}
      onOpenChange={(open) => !open && onClose()}
      title={record ? `Deactivate ${record.name}?` : `Deactivate ${noun}?`}
      description={description}
      confirmLabel={`Deactivate ${noun}`}
      isPending={mutation.isPending}
      onConfirm={confirm}
    />
  )
}
