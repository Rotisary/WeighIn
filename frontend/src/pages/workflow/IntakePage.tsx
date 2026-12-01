import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useDelivery, type Delivery } from '@/api/deliveries'
import { useRecordIntake, useWarehouses } from '@/api/warehouses'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { FormError, SelectField, TextareaField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { isTwoPlaceDecimal, toHundredths } from '@/lib/decimals'
import { deliveryActions } from '@/lib/deliveryActions'
import { formatKg, today } from '@/lib/format'
import { applyApiErrors } from '@/lib/forms'

import { DeliverySummary, StepNotAvailable } from './DeliverySummary'

const API_FIELDS = ['warehouse', 'quantity_stored', 'storage_date', 'remarks'] as const

function intakeSchema(netWeight: string) {
  const limit = toHundredths(netWeight) ?? 0
  return z.object({
    warehouse: z.string().min(1, 'Choose a warehouse.'),
    quantity_stored: z
      .string()
      .trim()
      .min(1, 'Enter the quantity stored.')
      .refine(isTwoPlaceDecimal, 'Enter a number with up to two decimals.')
      .refine((value) => (toHundredths(value) ?? 1) > 0, 'Quantity must be greater than 0.')
      .refine(
        (value) => (toHundredths(value) ?? 0) <= limit,
        `Quantity cannot be more than the net weight (${formatKg(netWeight)}).`,
      ),
    storage_date: z.string().min(1, 'Choose the storage date.'),
    remarks: z.string().trim(),
  })
}

type IntakeValues = z.infer<ReturnType<typeof intakeSchema>>

function IntakeForm({ delivery, netWeight }: { delivery: Delivery; netWeight: string }) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const record = useRecordIntake(delivery.delivery_reference)
  const warehouses = useWarehouses({ is_active: 'true', page_size: 100 })
  const warehouseOptions = (warehouses.data?.results ?? []).map((w) => ({
    value: String(w.id),
    label: `${w.name} (${w.location})`,
  }))
  const form = useForm<IntakeValues>({
    resolver: zodResolver(intakeSchema(netWeight)),
    defaultValues: { warehouse: '', quantity_stored: netWeight, storage_date: today(), remarks: '' },
  })

  async function onSubmit(values: IntakeValues) {
    try {
      const saved = await record.mutateAsync({
        warehouse: Number(values.warehouse),
        quantity_stored: values.quantity_stored,
        unit: 'KG',
        storage_date: values.storage_date,
        remarks: values.remarks,
      })
      toast.success(`${delivery.delivery_reference} stored in ${saved.warehouse.name}.`)
      // Officers only see their own deliveries and accepted ones, so another
      // officer's delivery leaves their scope once it is stored.
      const stillVisible = user?.role === 'ADMIN' || delivery.received_by.id === user?.id
      navigate(stillVisible ? `/deliveries/${delivery.delivery_reference}` : '/deliveries')
    } catch (error) {
      const message = applyApiErrors(error, form.setError, API_FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-5 px-5 py-5 sm:px-6">
        <FormError message={form.formState.errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            control={form.control}
            name="warehouse"
            label="Warehouse"
            required
            options={warehouseOptions}
            placeholder={warehouses.isPending ? 'Loading warehouses...' : 'Choose a warehouse'}
            hint={
              warehouses.data && warehouseOptions.length === 0
                ? 'No active warehouses. An administrator must add one first.'
                : 'Only active warehouses are listed.'
            }
            className="sm:col-span-2"
          />
          <TextField
            control={form.control}
            name="quantity_stored"
            label="Quantity stored (kg)"
            required
            inputMode="decimal"
            hint={`Up to the net weight of ${formatKg(netWeight)}.`}
          />
          <TextField control={form.control} name="storage_date" label="Storage date" required type="date" />
          <TextareaField control={form.control} name="remarks" label="Remarks" className="sm:col-span-2" />
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            Store produce
          </Button>
          <Button asChild variant="outline">
            <Link to={`/deliveries/${delivery.delivery_reference}`}>Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export default function IntakePage() {
  const reference = useParams().reference ?? ''
  const { user } = useAuth()
  const delivery = useDelivery(reference)

  if (delivery.isPending) {
    return <DetailSkeleton />
  }
  if (delivery.error) {
    return <DetailError error={delivery.error} noun="delivery" onRetry={() => void delivery.refetch()} />
  }
  const data = delivery.data
  const canStore = deliveryActions(data, user).includes('intake')

  return (
    <>
      <BackLink to={`/deliveries/${reference}`} label={`Back to ${reference}`} />
      <PageHeader
        title="Record warehouse intake"
        description="Store accepted produce. The delivery becomes Stored and counts toward inventory."
      />
      {canStore && data.net_weight ? (
        <section className="max-w-3xl rounded-xl border bg-card shadow-xs">
          <DeliverySummary
            items={[
              ['Delivery', data.delivery_reference],
              ['Farmer', data.farmer.full_name],
              ['Crop', data.crop.name],
              ['Net weight', formatKg(data.net_weight)],
            ]}
          />
          <IntakeForm delivery={data} netWeight={data.net_weight} />
        </section>
      ) : (
        <StepNotAvailable
          delivery={data}
          message={
            data.status === 'STORED'
              ? 'This delivery has already been stored.'
              : 'Only accepted deliveries can be stored in a warehouse.'
          }
        />
      )}
    </>
  )
}
