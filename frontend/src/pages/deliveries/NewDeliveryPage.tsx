import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useCrops } from '@/api/crops'
import { useRegisterDelivery } from '@/api/deliveries'
import { BackLink } from '@/components/BackLink'
import { FarmerPicker } from '@/components/FarmerPicker'
import { FormError, SelectField, TextareaField, TextField } from '@/components/FormFields'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { applyApiErrors } from '@/lib/forms'

function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const QUANTITY = /^\d+(\.\d{1,2})?$/

const deliverySchema = z.object({
  farmer: z
    .object({ id: z.number(), full_name: z.string(), farmer_code: z.string() })
    .nullable()
    .refine((value) => Boolean(value), 'Choose the farmer.'),
  crop: z.string().min(1, 'Choose the crop.'),
  estimated_quantity: z
    .string()
    .trim()
    .min(1, 'Enter the estimated quantity.')
    .refine(
      (value) => QUANTITY.test(value) && Number(value) > 0,
      'Enter a quantity greater than 0, with up to two decimals.',
    ),
  delivery_date: z.string().min(1, 'Choose the delivery date.'),
  delivery_location: z.string().trim().min(1, 'Enter where the produce was delivered.'),
  remarks: z.string().trim(),
})

type DeliveryValues = z.infer<typeof deliverySchema>

const API_FIELDS = ['farmer', 'crop', 'estimated_quantity', 'delivery_date', 'delivery_location', 'remarks'] as const

export default function NewDeliveryPage() {
  const navigate = useNavigate()
  const register = useRegisterDelivery()
  const crops = useCrops({ is_active: 'true', page_size: 100 })
  const cropOptions = (crops.data?.results ?? []).map((crop) => ({ value: String(crop.id), label: crop.name }))
  const form = useForm<DeliveryValues>({
    resolver: zodResolver(deliverySchema),
    defaultValues: {
      farmer: null,
      crop: '',
      estimated_quantity: '',
      delivery_date: today(),
      delivery_location: '',
      remarks: '',
    },
  })

  async function onSubmit(values: DeliveryValues) {
    try {
      const delivery = await register.mutateAsync({
        farmer: values.farmer!.id,
        crop: Number(values.crop),
        estimated_quantity: values.estimated_quantity,
        delivery_date: values.delivery_date,
        delivery_location: values.delivery_location,
        remarks: values.remarks,
        unit: 'KG',
      })
      toast.success(`Delivery ${delivery.delivery_reference} was registered.`)
      navigate(`/deliveries/${delivery.delivery_reference}`)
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
      <BackLink to="/deliveries" label="Back to deliveries" />
      <PageHeader
        title="Register delivery"
        description="Record produce a farmer has brought in. A DEL-YYYY-NNNNN reference is generated when you save."
      />
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          noValidate
          className="grid max-w-3xl gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
        >
          <FormError message={form.formState.errors.root?.server?.message} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              control={form.control}
              name="farmer"
              render={({ field, fieldState }) => (
                <FormItem className="sm:col-span-2">
                  <FormLabel required>Farmer</FormLabel>
                  <FormControl>
                    <FarmerPicker
                      activeOnly
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      invalid={!!fieldState.error}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <SelectField
              control={form.control}
              name="crop"
              label="Crop"
              required
              placeholder={crops.isPending ? 'Loading crops...' : 'Choose crop'}
              options={cropOptions}
              disabled={crops.isPending}
            />
            <TextField
              control={form.control}
              name="estimated_quantity"
              label="Estimated quantity (kg)"
              required
              inputMode="decimal"
              placeholder="4500"
              hint="The farmer's estimate; the net weight is recorded at weighing."
            />
            <TextField control={form.control} name="delivery_date" label="Delivery date" required type="date" />
            <TextField
              control={form.control}
              name="delivery_location"
              label="Delivery location"
              required
              placeholder="Zaria collection centre"
            />
            <TextareaField control={form.control} name="remarks" label="Remarks" className="sm:col-span-2" />
          </div>
          <div className="flex flex-wrap gap-2 border-t pt-5">
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              Register delivery
            </Button>
            <Button asChild variant="outline">
              <Link to="/deliveries">Cancel</Link>
            </Button>
          </div>
        </form>
      </Form>
    </>
  )
}
