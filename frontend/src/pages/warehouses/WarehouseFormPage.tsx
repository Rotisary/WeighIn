import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useCreateWarehouse, useUpdateWarehouse, useWarehouse, type Warehouse } from '@/api/warehouses'
import { BackLink } from '@/components/BackLink'
import { FormError, TextareaField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { applyApiErrors } from '@/lib/forms'

const warehouseSchema = z.object({
  name: z.string().trim().min(1, 'Enter the warehouse name.'),
  location: z.string().trim().min(1, 'Enter where the warehouse is.'),
  description: z.string().trim(),
})

type WarehouseValues = z.infer<typeof warehouseSchema>

const FIELDS = ['name', 'location', 'description'] as const

function WarehouseForm({ warehouse }: { warehouse?: Warehouse }) {
  const navigate = useNavigate()
  const create = useCreateWarehouse()
  const update = useUpdateWarehouse(warehouse?.id ?? 0)
  const form = useForm<WarehouseValues>({
    resolver: zodResolver(warehouseSchema),
    defaultValues: {
      name: warehouse?.name ?? '',
      location: warehouse?.location ?? '',
      description: warehouse?.description ?? '',
    },
  })

  async function onSubmit(values: WarehouseValues) {
    try {
      const saved = warehouse ? await update.mutateAsync(values) : await create.mutateAsync(values)
      toast.success(warehouse ? `${saved.name} was saved.` : `${saved.name} was added.`)
      navigate(`/warehouses/${saved.id}`)
    } catch (error) {
      const message = applyApiErrors(error, form.setError, FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="grid max-w-3xl gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
      >
        <FormError message={form.formState.errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="name" label="Name" required />
          <TextField control={form.control} name="location" label="Location" required placeholder="Zaria" />
          <TextareaField
            control={form.control}
            name="description"
            label="Description"
            className="sm:col-span-2"
          />
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            {warehouse ? 'Save changes' : 'Add warehouse'}
          </Button>
          <Button asChild variant="outline">
            <Link to={warehouse ? `/warehouses/${warehouse.id}` : '/warehouses'}>Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export function NewWarehousePage() {
  return (
    <>
      <BackLink to="/warehouses" label="Back to warehouses" />
      <PageHeader title="Add warehouse" description="New warehouses are active and can receive accepted produce." />
      <WarehouseForm />
    </>
  )
}

export function EditWarehousePage() {
  const id = Number(useParams().id)
  const warehouse = useWarehouse(id)

  if (warehouse.isPending) {
    return <DetailSkeleton />
  }
  if (warehouse.error) {
    return <DetailError error={warehouse.error} noun="warehouse" onRetry={() => void warehouse.refetch()} />
  }
  return (
    <>
      <BackLink to={`/warehouses/${id}`} label="Back to warehouse" />
      <PageHeader title={`Edit ${warehouse.data.name}`} description={warehouse.data.location} />
      <WarehouseForm warehouse={warehouse.data} />
    </>
  )
}
