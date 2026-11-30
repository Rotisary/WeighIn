import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { useCreateCrop, useCrop, useUpdateCrop, type Crop } from '@/api/crops'
import { BackLink } from '@/components/BackLink'
import { FormError, TextareaField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { applyApiErrors } from '@/lib/forms'

const cropSchema = z.object({
  name: z.string().trim().min(1, 'Enter the crop name.'),
  category: z.string().trim().min(1, 'Enter a category, for example Cereal.'),
  description: z.string().trim(),
})

type CropValues = z.infer<typeof cropSchema>

const FIELDS = ['name', 'category', 'description'] as const

function CropForm({ crop }: { crop?: Crop }) {
  const navigate = useNavigate()
  const create = useCreateCrop()
  const update = useUpdateCrop(crop?.id ?? 0)
  const form = useForm<CropValues>({
    resolver: zodResolver(cropSchema),
    defaultValues: {
      name: crop?.name ?? '',
      category: crop?.category ?? '',
      description: crop?.description ?? '',
    },
  })

  async function onSubmit(values: CropValues) {
    try {
      const saved = crop ? await update.mutateAsync(values) : await create.mutateAsync(values)
      toast.success(crop ? `${saved.name} was saved.` : `${saved.name} was added.`)
      navigate(`/crops/${saved.id}`)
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
          <TextField control={form.control} name="name" label="Name" required hint="Names are unique, ignoring case." />
          <TextField control={form.control} name="category" label="Category" required placeholder="Cereal" />
          <div className="grid gap-2">
            <Label htmlFor="crop-unit">Default unit</Label>
            <Input id="crop-unit" value="Kilogram (kg)" disabled readOnly />
            <p className="text-xs text-muted-foreground">All quantities are recorded in kilograms.</p>
          </div>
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
            {crop ? 'Save changes' : 'Add crop type'}
          </Button>
          <Button asChild variant="outline">
            <Link to={crop ? `/crops/${crop.id}` : '/crops'}>Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export function NewCropPage() {
  return (
    <>
      <BackLink to="/crops" label="Back to crop types" />
      <PageHeader title="Add crop type" description="New crops are active and can be used for deliveries." />
      <CropForm />
    </>
  )
}

export function EditCropPage() {
  const id = Number(useParams().id)
  const crop = useCrop(id)

  if (crop.isPending) {
    return <DetailSkeleton />
  }
  if (crop.error) {
    return <DetailError error={crop.error} noun="crop" onRetry={() => void crop.refetch()} />
  }
  return (
    <>
      <BackLink to={`/crops/${id}`} label="Back to crop" />
      <PageHeader title={`Edit ${crop.data.name}`} description={crop.data.category} />
      <CropForm crop={crop.data} />
    </>
  )
}
