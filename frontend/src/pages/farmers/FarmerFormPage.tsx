import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useCreateFarmer, useFarmer, useUpdateFarmer, type Farmer, type FarmerInput, type Gender } from '@/api/farmers'
import { BackLink } from '@/components/BackLink'
import { FormError, SelectField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { applyApiErrors } from '@/lib/forms'

const required = (message: string) => z.string().trim().min(1, message)

const farmerSchema = z.object({
  first_name: required('Enter the first name.'),
  last_name: required('Enter the last name.'),
  phone_number: required('Enter a phone number.'),
  gender: required('Choose a gender.'),
  state: required('Enter the state.'),
  lga: required('Enter the LGA.'),
  address: required('Enter the address.'),
})

type FarmerValues = z.infer<typeof farmerSchema>

const FIELDS = ['first_name', 'last_name', 'phone_number', 'gender', 'state', 'lga', 'address'] as const

const GENDER_OPTIONS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
]

function toValues(farmer?: Farmer): FarmerValues {
  return {
    first_name: farmer?.first_name ?? '',
    last_name: farmer?.last_name ?? '',
    phone_number: farmer?.phone_number ?? '',
    gender: farmer?.gender ?? '',
    state: farmer?.state ?? '',
    lga: farmer?.lga ?? '',
    address: farmer?.address ?? '',
  }
}

function FarmerForm({ farmer }: { farmer?: Farmer }) {
  const navigate = useNavigate()
  const create = useCreateFarmer()
  const update = useUpdateFarmer(farmer?.id ?? 0)
  const form = useForm<FarmerValues>({
    resolver: zodResolver(farmerSchema),
    defaultValues: toValues(farmer),
  })

  async function onSubmit(values: FarmerValues) {
    const input: FarmerInput = { ...values, gender: values.gender as Gender }
    try {
      if (farmer) {
        const saved = await update.mutateAsync(input)
        toast.success(`${saved.full_name}'s details were saved.`)
        navigate(`/farmers/${saved.id}`)
      } else {
        const saved = await create.mutateAsync(input)
        toast.success(`${saved.full_name} was registered as ${saved.farmer_code}.`)
        navigate(`/farmers/${saved.id}`)
      }
    } catch (error) {
      const message = applyApiErrors(error, form.setError, FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting
  const cancelTo = farmer ? `/farmers/${farmer.id}` : '/farmers'

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="grid max-w-3xl gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
      >
        <FormError message={form.formState.errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="first_name" label="First name" required autoComplete="off" />
          <TextField control={form.control} name="last_name" label="Last name" required autoComplete="off" />
          <TextField
            control={form.control}
            name="phone_number"
            label="Phone number"
            required
            inputMode="tel"
            hint="Nigerian mobile number: 08031234567, 2348031234567 or +2348031234567."
          />
          <SelectField
            control={form.control}
            name="gender"
            label="Gender"
            required
            placeholder="Choose gender"
            options={GENDER_OPTIONS}
          />
          <TextField control={form.control} name="state" label="State" required />
          <TextField control={form.control} name="lga" label="LGA" required hint="Local government area" />
          <TextField control={form.control} name="address" label="Address" required className="sm:col-span-2" />
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            {farmer ? 'Save changes' : 'Register farmer'}
          </Button>
          <Button asChild variant="outline">
            <Link to={cancelTo}>Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export function NewFarmerPage() {
  return (
    <>
      <BackLink to="/farmers" label="Back to farmers" />
      <PageHeader
        title="Register farmer"
        description="A farmer code (FARM-YYYY-NNNNN) is generated when you save."
      />
      <FarmerForm />
    </>
  )
}

export function EditFarmerPage() {
  const id = Number(useParams().id)
  const farmer = useFarmer(id)

  if (farmer.isPending) {
    return <DetailSkeleton />
  }
  if (farmer.error) {
    return <DetailError error={farmer.error} noun="farmer" onRetry={() => void farmer.refetch()} />
  }
  return (
    <>
      <BackLink to={`/farmers/${id}`} label="Back to farmer" />
      <PageHeader title={`Edit ${farmer.data.full_name}`} description={farmer.data.farmer_code} />
      <FarmerForm farmer={farmer.data} />
    </>
  )
}
