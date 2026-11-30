import { zodResolver } from '@hookform/resolvers/zod'
import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import {
  GRADE_LABELS,
  useDelivery,
  useSubmitAssessment,
  useWeighing,
  type AssessmentInput,
  type Delivery,
  type Grade,
} from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FormError, TextareaField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form'
import { isTwoPlaceDecimal, toHundredths } from '@/lib/decimals'
import { deliveryActions } from '@/lib/deliveryActions'
import { formatDate, formatKg } from '@/lib/format'
import { applyApiErrors } from '@/lib/forms'
import { cn } from '@/lib/utils'

import { DeliverySummary, StepNotAvailable } from './DeliverySummary'

const percentage = (missing: string) =>
  z
    .string()
    .trim()
    .min(1, missing)
    .refine(isTwoPlaceDecimal, 'Enter a number with up to two decimals.')
    .refine((value) => (toHundredths(value) ?? 0) <= 10000, 'Must be between 0 and 100.')

const assessmentSchema = z
  .object({
    moisture_content: percentage('Enter the moisture content.'),
    foreign_matter_percentage: percentage('Enter the foreign matter percentage.'),
    damaged_produce_percentage: percentage('Enter the damaged produce percentage.'),
    quality_grade: z.string().min(1, 'Choose a grade.'),
    assessment_result: z.string().min(1, 'Choose Passed or Failed.'),
    remarks: z.string().trim(),
  })
  .refine((values) => !(values.quality_grade === 'REJECTED' && values.assessment_result === 'PASSED'), {
    path: ['assessment_result'],
    message: 'A REJECTED grade must have a FAILED result.',
  })

type AssessmentValues = z.infer<typeof assessmentSchema>

const FIELDS = [
  'moisture_content',
  'foreign_matter_percentage',
  'damaged_produce_percentage',
  'quality_grade',
  'assessment_result',
  'remarks',
] as const

const GRADES = Object.keys(GRADE_LABELS) as Grade[]

function AssessmentForm({ delivery }: { delivery: Delivery }) {
  const navigate = useNavigate()
  const submit = useSubmitAssessment(delivery.delivery_reference)
  const [confirming, setConfirming] = useState<AssessmentValues | null>(null)
  const form = useForm<AssessmentValues>({
    resolver: zodResolver(assessmentSchema),
    defaultValues: {
      moisture_content: '',
      foreign_matter_percentage: '',
      damaged_produce_percentage: '',
      quality_grade: '',
      assessment_result: '',
      remarks: '',
    },
  })

  // mutateAsync, not mutate: the refreshed delivery is no longer awaiting
  // inspection, which unmounts this form before mutate's callbacks would run.
  async function send() {
    if (!confirming) {
      return
    }
    const input: AssessmentInput = {
      ...confirming,
      quality_grade: confirming.quality_grade as Grade,
      assessment_result: confirming.assessment_result as AssessmentInput['assessment_result'],
    }
    try {
      await submit.mutateAsync(input)
      const passed = input.assessment_result === 'PASSED'
      toast.success(`${delivery.delivery_reference} was ${passed ? 'accepted' : 'rejected'}.`)
      navigate(`/deliveries/${delivery.delivery_reference}`)
    } catch (error) {
      setConfirming(null)
      const message = applyApiErrors(error, form.setError, FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const passed = confirming?.assessment_result === 'PASSED'

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(setConfirming)} noValidate className="grid gap-0">
        <div className="px-5 pt-5 sm:px-6">
          <FormError message={form.formState.errors.root?.server?.message} />
        </div>
        <fieldset className="grid gap-4 border-b px-5 py-5 sm:grid-cols-3 sm:px-6">
          <legend className="sr-only">Measurements</legend>
          <TextField control={form.control} name="moisture_content" label="Moisture content (%)" required inputMode="decimal" />
          <TextField control={form.control} name="foreign_matter_percentage" label="Foreign matter (%)" required inputMode="decimal" />
          <TextField control={form.control} name="damaged_produce_percentage" label="Damaged produce (%)" required inputMode="decimal" />
          <p className="text-xs text-muted-foreground sm:col-span-3">Percentages from 0 to 100, up to two decimals.</p>
        </fieldset>

        <FormField
          control={form.control}
          name="quality_grade"
          render={({ field }) => (
            <FormItem className="border-b px-5 py-5 sm:px-6">
              <FormLabel required>Grade</FormLabel>
              <FormControl>
                <div role="radiogroup" aria-label="Grade" className="flex w-fit flex-wrap overflow-hidden rounded-md border border-input">
                  {GRADES.map((grade) => (
                    <label
                      key={grade}
                      className={cn(
                        'cursor-pointer border-r border-input px-4 py-2 text-sm font-medium last:border-r-0 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/30',
                        field.value === grade
                          ? grade === 'REJECTED'
                            ? 'bg-destructive text-white'
                            : 'bg-primary text-primary-foreground'
                          : 'text-neutral-ink hover:bg-secondary',
                      )}
                    >
                      <input
                        type="radio"
                        name={field.name}
                        value={grade}
                        checked={field.value === grade}
                        onChange={() => field.onChange(grade)}
                        className="sr-only"
                      />
                      {GRADE_LABELS[grade]}
                    </label>
                  ))}
                </div>
              </FormControl>
              <p className="text-xs text-muted-foreground">A Rejected grade can only be submitted with a Failed result.</p>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="assessment_result"
          render={({ field }) => (
            <FormItem className="border-b px-5 py-5 sm:px-6">
              <FormLabel required>Decision</FormLabel>
              <FormControl>
                <div role="radiogroup" aria-label="Decision" className="grid gap-3 sm:grid-cols-2">
                  {(['PASSED', 'FAILED'] as const).map((result) => {
                    const isPass = result === 'PASSED'
                    const selected = field.value === result
                    return (
                      <label
                        key={result}
                        className={cn(
                          'flex cursor-pointer items-start gap-3 rounded-xl border-[1.5px] bg-card p-4 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/30',
                          selected && isPass && 'border-success bg-success-soft',
                          selected && !isPass && 'border-destructive bg-danger-soft',
                          !selected && 'border-input',
                        )}
                      >
                        <input
                          type="radio"
                          name={field.name}
                          value={result}
                          checked={selected}
                          onChange={() => field.onChange(result)}
                          className="sr-only"
                        />
                        <span
                          className={cn(
                            'grid size-8 shrink-0 place-items-center rounded-full',
                            isPass ? 'bg-success-soft text-success-ink' : 'bg-danger-soft text-danger-ink',
                          )}
                        >
                          {isPass ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                        </span>
                        <span>
                          <span className="block font-semibold">{isPass ? 'Passed' : 'Failed'}</span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                            {isPass
                              ? 'The delivery moves to Accepted and can be stored and paid for.'
                              : 'The delivery moves to Rejected and can only be returned to the farmer.'}
                          </span>
                        </span>
                      </label>
                    )
                  })}
                </div>
              </FormControl>
              <p className="text-xs text-muted-foreground">You decide the result; there are no automatic thresholds.</p>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="px-5 py-5 sm:px-6">
          <TextareaField control={form.control} name="remarks" label="Inspection remarks" hint="Shown on the delivery page." />
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-b-xl border-t bg-secondary px-5 py-4 sm:px-6">
          <span className="mr-auto text-xs text-muted-foreground">An assessment cannot be changed once submitted.</span>
          <Button asChild variant="outline">
            <Link to={`/deliveries/${delivery.delivery_reference}`}>Cancel</Link>
          </Button>
          <Button type="submit">Review and submit</Button>
        </div>
      </form>

      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => !open && setConfirming(null)}
        title={`${passed ? 'Accept' : 'Reject'} ${delivery.delivery_reference}?`}
        description={
          passed
            ? `${delivery.farmer.full_name}'s ${delivery.crop.name.toLowerCase()} will be marked Accepted and can then be stored and paid for. This assessment cannot be changed after you submit.`
            : `${delivery.farmer.full_name}'s ${delivery.crop.name.toLowerCase()} will be marked Rejected and can then only be returned to the farmer. This assessment cannot be changed after you submit.`
        }
        confirmLabel={passed ? 'Accept delivery' : 'Reject delivery'}
        tone={passed ? 'default' : 'danger'}
        isPending={submit.isPending}
        onConfirm={() => void send()}
      >
        {confirming ? (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-md bg-secondary px-4 py-3 text-sm">
            <dt className="text-muted-foreground">Grade</dt>
            <dd className="font-medium">{GRADE_LABELS[confirming.quality_grade as Grade]}</dd>
            <dt className="text-muted-foreground">Result</dt>
            <dd className={cn('font-medium', passed ? 'text-success-ink' : 'text-danger-ink')}>{passed ? 'Passed' : 'Failed'}</dd>
            <dt className="text-muted-foreground">Moisture</dt>
            <dd className="font-medium">{confirming.moisture_content}%</dd>
            <dt className="text-muted-foreground">Foreign matter</dt>
            <dd className="font-medium">{confirming.foreign_matter_percentage}%</dd>
            <dt className="text-muted-foreground">Damaged</dt>
            <dd className="font-medium">{confirming.damaged_produce_percentage}%</dd>
          </dl>
        ) : null}
      </ConfirmDialog>
    </Form>
  )
}

export default function AssessmentPage() {
  const reference = useParams().reference ?? ''
  const { user } = useAuth()
  const delivery = useDelivery(reference)
  const weighing = useWeighing(reference)

  if (delivery.isPending) {
    return <DetailSkeleton />
  }
  if (delivery.error) {
    return <DetailError error={delivery.error} noun="delivery" onRetry={() => void delivery.refetch()} />
  }
  const data = delivery.data
  const canAssess = deliveryActions(data, user).includes('assess')

  return (
    <>
      <BackLink to={`/deliveries/${reference}`} label={`Back to ${reference}`} />
      <PageHeader title="Assess delivery" description="Record the measurements and your decision." />
      {canAssess ? (
        <section className="max-w-3xl rounded-xl border bg-card shadow-xs">
          <DeliverySummary
            items={[
              ['Delivery', data.delivery_reference],
              ['Farmer', data.farmer.full_name],
              ['Crop', data.crop.name],
              ['Net weight', formatKg(data.net_weight)],
              ['Weighed', weighing.data ? `${formatDate(weighing.data.weighing_date)}, ${weighing.data.weighed_by.full_name}` : '-'],
            ]}
          />
          <AssessmentForm delivery={data} />
        </section>
      ) : (
        <StepNotAvailable delivery={data} message="This delivery is not awaiting inspection." />
      )}
    </>
  )
}
