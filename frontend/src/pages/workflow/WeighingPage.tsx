import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useDelivery, useRecordWeighing, type Delivery } from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { FormError, TextareaField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { isTwoPlaceDecimal, netWeightPreview, toHundredths } from '@/lib/decimals'
import { deliveryActions } from '@/lib/deliveryActions'
import { formatDate, formatKg } from '@/lib/format'
import { applyApiErrors } from '@/lib/forms'

import { DeliverySummary, StepNotAvailable } from './DeliverySummary'

const weight = (missing: string) =>
  z
    .string()
    .trim()
    .min(1, missing)
    .refine(isTwoPlaceDecimal, 'Enter a number with up to two decimals.')

const weighingSchema = z
  .object({
    gross_weight: weight('Enter the gross weight.').refine(
      (value) => (toHundredths(value) ?? 0) > 0,
      'Gross weight must be greater than 0.',
    ),
    tare_weight: weight('Enter the tare weight.'),
    remarks: z.string().trim(),
  })
  .refine(
    (values) => {
      const gross = toHundredths(values.gross_weight)
      const tare = toHundredths(values.tare_weight)
      return gross === null || tare === null || tare < gross
    },
    { path: ['tare_weight'], message: 'Tare weight must be less than gross weight.' },
  )

type WeighingValues = z.infer<typeof weighingSchema>

function WeighingForm({ delivery }: { delivery: Delivery }) {
  const navigate = useNavigate()
  const record = useRecordWeighing(delivery.delivery_reference)
  const form = useForm<WeighingValues>({
    resolver: zodResolver(weighingSchema),
    defaultValues: { gross_weight: '', tare_weight: '', remarks: '' },
  })
  const [gross, tare] = useWatch({ control: form.control, name: ['gross_weight', 'tare_weight'] })
  const preview = netWeightPreview(gross ?? '', tare ?? '')

  async function onSubmit(values: WeighingValues) {
    try {
      const saved = await record.mutateAsync({
        gross_weight: values.gross_weight,
        tare_weight: values.tare_weight,
        unit: 'KG',
        remarks: values.remarks,
      })
      toast.success(`Weighing recorded: net weight ${formatKg(saved.net_weight)}.`)
      navigate(`/deliveries/${delivery.delivery_reference}`)
    } catch (error) {
      const message = applyApiErrors(error, form.setError, ['gross_weight', 'tare_weight', 'remarks'])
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
          <TextField
            control={form.control}
            name="gross_weight"
            label="Gross weight (kg)"
            required
            inputMode="decimal"
            placeholder="6000"
            hint="Truck or container with the produce."
          />
          <TextField
            control={form.control}
            name="tare_weight"
            label="Tare weight (kg)"
            required
            inputMode="decimal"
            placeholder="1500"
            hint="The empty truck or container."
          />
          <div className="grid gap-2">
            <Label htmlFor="weighing-unit">Measurement unit</Label>
            <Input id="weighing-unit" value="Kilogram (kg)" disabled readOnly />
          </div>
          <div
            className="grid content-start gap-1 rounded-md bg-accent px-4 py-3"
            aria-live="polite"
            aria-label="Net weight preview"
          >
            <span className="text-xs text-muted-foreground">Net weight = gross - tare</span>
            <span className="text-xl font-semibold text-primary tabular-nums">
              {preview ? formatKg(preview) : '-'}
            </span>
            <span className="text-xs text-muted-foreground">
              {preview ? 'Preview; the server calculates the recorded value.' : 'Enter both weights, tare below gross.'}
            </span>
          </div>
          <TextareaField control={form.control} name="remarks" label="Remarks" className="sm:col-span-2" />
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            Record weighing
          </Button>
          <Button asChild variant="outline">
            <Link to={`/deliveries/${delivery.delivery_reference}`}>Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export default function WeighingPage() {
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
  const canWeigh = deliveryActions(data, user).includes('weigh')

  return (
    <>
      <BackLink to={`/deliveries/${reference}`} label={`Back to ${reference}`} />
      <PageHeader title="Record weighing" description="Weigh the produce on arrival. A weighing cannot be changed once saved." />
      {canWeigh ? (
        <section className="max-w-3xl rounded-xl border bg-card shadow-xs">
          <DeliverySummary
            items={[
              ['Delivery', data.delivery_reference],
              ['Farmer', data.farmer.full_name],
              ['Crop', data.crop.name],
              ['Estimated quantity', formatKg(data.estimated_quantity)],
              ['Delivery date', formatDate(data.delivery_date)],
            ]}
          />
          <WeighingForm delivery={data} />
        </section>
      ) : (
        <StepNotAvailable
          delivery={data}
          message={
            data.status === 'REGISTERED'
              ? 'Only the receiving officer who registered this delivery can weigh it.'
              : 'This delivery has already been weighed.'
          }
        />
      )}
    </>
  )
}
