import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useDeliveries, type Delivery } from '@/api/deliveries'
import { useCreatePayment } from '@/api/payments'
import { BackLink } from '@/components/BackLink'
import { FormError, SelectField, TextareaField, TextField } from '@/components/FormFields'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { isTwoPlaceDecimal, toHundredths } from '@/lib/decimals'
import { formatKg, formatNaira } from '@/lib/format'
import { applyApiErrors } from '@/lib/forms'

import { DeliverySummary } from '../workflow/DeliverySummary'

const paymentSchema = z.object({
  delivery: z.string().min(1, 'Choose the delivery to pay for.'),
  price_per_unit: z
    .string()
    .trim()
    .min(1, 'Enter the price per kg.')
    .refine(isTwoPlaceDecimal, 'Enter an amount with up to two decimals.')
    .refine((value) => (toHundredths(value) ?? 1) > 0, 'Price must be greater than 0.'),
  remarks: z.string().trim(),
})

type PaymentValues = z.infer<typeof paymentSchema>

const API_FIELDS = ['delivery', 'price_per_unit', 'remarks'] as const

/** Deliveries a payment can be created for (the API refuses any other, and any already paid). */
function usePayableDeliveries(): { deliveries: Delivery[]; isPending: boolean } {
  const accepted = useDeliveries({ status: 'ACCEPTED', page_size: 100 })
  const stored = useDeliveries({ status: 'STORED', page_size: 100 })
  const deliveries = [...(accepted.data?.results ?? []), ...(stored.data?.results ?? [])].sort((a, b) =>
    a.delivery_reference.localeCompare(b.delivery_reference),
  )
  return { deliveries, isPending: accepted.isPending || stored.isPending }
}

export default function NewPaymentPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const create = useCreatePayment()
  const payable = usePayableDeliveries()
  const form = useForm<PaymentValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { delivery: params.get('delivery') ?? '', price_per_unit: '', remarks: '' },
  })
  const chosenReference = useWatch({ control: form.control, name: 'delivery' })
  const chosen = payable.deliveries.find((d) => d.delivery_reference === chosenReference)
  const options = payable.deliveries.map((d) => ({
    value: d.delivery_reference,
    label: `${d.delivery_reference} - ${d.farmer.full_name} (${d.crop.name})`,
  }))

  async function onSubmit(values: PaymentValues) {
    try {
      const saved = await create.mutateAsync(values)
      toast.success(`${saved.payment_reference} created: ${formatNaira(saved.total_amount)} pending.`)
      navigate(`/payments/${saved.payment_reference}`)
    } catch (error) {
      const message = applyApiErrors(error, form.setError, API_FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting

  return (
    <>
      <BackLink to="/payments" label="Back to payments" />
      <PageHeader
        title="Create payment"
        description="Record what a farmer is owed for an accepted or stored delivery. The server calculates the total."
      />
      <section className="max-w-3xl rounded-xl border bg-card shadow-xs">
        {chosen ? (
          <DeliverySummary
            items={[
              ['Delivery', chosen.delivery_reference],
              ['Farmer', chosen.farmer.full_name],
              ['Crop', chosen.crop.name],
              ['Accepted quantity', formatKg(chosen.net_weight)],
            ]}
          />
        ) : null}
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-5 px-5 py-5 sm:px-6">
            <FormError message={form.formState.errors.root?.server?.message} />
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                control={form.control}
                name="delivery"
                label="Delivery"
                required
                options={options}
                placeholder={payable.isPending ? 'Loading deliveries...' : 'Choose a delivery'}
                hint={
                  !payable.isPending && options.length === 0
                    ? 'No accepted or stored deliveries yet.'
                    : 'Accepted and stored deliveries. Each delivery can have one payment.'
                }
                className="sm:col-span-2"
              />
              <TextField
                control={form.control}
                name="price_per_unit"
                label="Price per kg (₦)"
                required
                inputMode="decimal"
                placeholder="500"
                hint="Total = accepted quantity x price per kg, calculated by the server."
              />
              <TextareaField control={form.control} name="remarks" label="Remarks" className="sm:col-span-2" />
            </div>
            <div className="flex flex-wrap gap-2 border-t pt-5">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
                Create payment
              </Button>
              <Button asChild variant="outline">
                <Link to="/payments">Cancel</Link>
              </Button>
            </div>
          </form>
        </Form>
      </section>
    </>
  )
}
