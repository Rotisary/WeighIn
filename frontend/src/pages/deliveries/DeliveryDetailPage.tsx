import { ClipboardCheck, History, Package, Receipt, Scale, Truck, Warehouse } from 'lucide-react'
import { Link, useParams } from 'react-router'

import {
  GRADE_LABELS,
  useAssessment,
  useDelivery,
  useDeliveryPayment,
  useDeliveryTimeline,
  useIntake,
  useWeighing,
  type Delivery,
} from '@/api/deliveries'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { DetailCard, DetailList } from '@/components/DetailCard'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { deliveryStages } from '@/lib/deliveryStages'
import { formatDate, formatKg, formatNaira } from '@/lib/format'
import { statusLabel } from '@/lib/status'

import { DeliveryActionButtons } from '../workflow/DeliveryActionButtons'
import { formatDateTime, LockNote, Measures, PartBody, ProcessingTimeline } from './DeliveryParts'

function DeliveryInformation({ delivery, linkFarmer }: { delivery: Delivery; linkFarmer: boolean }) {
  const farmer = linkFarmer ? (
    <Link to={`/farmers/${delivery.farmer.id}`} className="text-primary hover:underline">
      {delivery.farmer.full_name}
    </Link>
  ) : (
    delivery.farmer.full_name
  )
  return (
    <DetailCard title="Delivery information" icon={<Truck />}>
      <DetailList
        items={[
          ['Farmer', <span key="farmer">{farmer} <span className="font-normal text-muted-foreground">· {delivery.farmer.farmer_code}</span></span>],
          ['Crop', delivery.crop.name],
          ['Delivery date', formatDate(delivery.delivery_date)],
          ['Estimated quantity', formatKg(delivery.estimated_quantity)],
          ['Location', delivery.delivery_location],
          ['Received by', delivery.received_by.full_name],
          ['Registered', formatDateTime(delivery.created_at)],
          ['Remarks', delivery.remarks],
        ]}
      />
    </DetailCard>
  )
}

function WeighingSection({ reference }: { reference: string }) {
  const weighing = useWeighing(reference)
  return (
    <DetailCard
      title="Weighing"
      icon={<Scale />}
      actions={weighing.data ? <LockNote>Weighing records cannot be changed</LockNote> : null}
    >
      <PartBody
        query={weighing}
        empty={<EmptyState icon={<Scale aria-hidden="true" />} title="Not weighed yet" description="The receiving officer records the gross and tare weight." />}
      >
        {(record) => (
          <>
            <Measures
              items={[
                { label: 'Gross weight', value: formatKg(record.gross_weight) },
                { label: 'Tare weight', value: formatKg(record.tare_weight) },
                { label: 'Net weight', value: formatKg(record.net_weight), highlight: true },
              ]}
            />
            <DetailList
              items={[
                ['Weighed by', record.weighed_by.full_name],
                ['Weighing date', formatDate(record.weighing_date)],
                ['Remarks', record.remarks],
              ]}
            />
          </>
        )}
      </PartBody>
    </DetailCard>
  )
}

function AssessmentSection({ reference }: { reference: string }) {
  const assessment = useAssessment(reference)
  return (
    <DetailCard
      title="Quality assessment"
      icon={<ClipboardCheck />}
      actions={assessment.data ? <LockNote>Assessments cannot be changed</LockNote> : null}
    >
      <PartBody
        query={assessment}
        empty={<EmptyState icon={<ClipboardCheck aria-hidden="true" />} title="Not inspected yet" description="A quality inspector assesses weighed deliveries." />}
      >
        {(record) => (
          <>
            <Measures
              items={[
                { label: 'Moisture content', value: `${record.moisture_content}%` },
                { label: 'Foreign matter', value: `${record.foreign_matter_percentage}%` },
                { label: 'Damaged produce', value: `${record.damaged_produce_percentage}%` },
              ]}
            />
            <DetailList
              items={[
                ['Grade', GRADE_LABELS[record.quality_grade]],
                ['Result', <StatusBadge key="result" status={record.assessment_result} />],
                ['Inspected by', record.inspected_by.full_name],
                ['Inspection date', formatDate(record.inspection_date)],
                ['Remarks', record.remarks],
              ]}
            />
          </>
        )}
      </PartBody>
    </DetailCard>
  )
}

function WarehouseSection({ reference }: { reference: string }) {
  const intake = useIntake(reference)
  return (
    <DetailCard title="Warehouse" icon={<Warehouse />}>
      <PartBody
        query={intake}
        empty={<EmptyState icon={<Package aria-hidden="true" />} title="Not stored yet" description="Accepted deliveries are stored through a warehouse intake." />}
      >
        {(record) => (
          <DetailList
            items={[
              ['Warehouse', record.warehouse.name],
              ['Quantity stored', formatKg(record.quantity_stored)],
              ['Stored by', record.stored_by.full_name],
              ['Storage date', formatDate(record.storage_date)],
              ['Remarks', record.remarks],
            ]}
          />
        )}
      </PartBody>
    </DetailCard>
  )
}

function PaymentSection({ delivery }: { delivery: Delivery }) {
  const reference = delivery.delivery_reference
  const payment = useDeliveryPayment(reference, true)
  const payable = delivery.status === 'ACCEPTED' || delivery.status === 'STORED'
  return (
    <DetailCard title="Payment" icon={<Receipt />}>
      <PartBody
        query={payment}
        empty={
          <EmptyState
            icon={<Receipt aria-hidden="true" />}
            title="No payment record"
            description={
              payable
                ? 'Record what the farmer is owed for this delivery.'
                : 'Payment records are created for accepted or stored deliveries.'
            }
            action={
              payable ? (
                <Button asChild size="sm">
                  <Link to={`/payments/new?delivery=${encodeURIComponent(reference)}`}>Create payment</Link>
                </Button>
              ) : null
            }
          />
        }
      >
        {(record) => (
          <DetailList
            items={[
              ['Reference', record.payment_reference],
              ['Accepted quantity', formatKg(record.accepted_quantity)],
              ['Price per kg', formatNaira(record.price_per_unit)],
              ['Total amount', formatNaira(record.total_amount)],
              ['Status', <StatusBadge key="status" status={record.status} />],
              ['Payment date', formatDate(record.payment_date)],
            ]}
          />
        )}
      </PartBody>
    </DetailCard>
  )
}

export default function DeliveryDetailPage() {
  const reference = useParams().reference ?? ''
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const delivery = useDelivery(reference)
  const timeline = useDeliveryTimeline(reference)

  if (delivery.isPending) {
    return <DetailSkeleton />
  }
  if (delivery.error) {
    return (
      <>
        <BackLink to="/deliveries" label="Back to deliveries" />
        <DetailError error={delivery.error} noun="delivery" onRetry={() => void delivery.refetch()} />
      </>
    )
  }

  const data = delivery.data
  return (
    <>
      <BackLink to="/deliveries" label="Back to deliveries" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.delivery_reference}
            <StatusBadge status={data.status} />
          </span>
        }
        description={`${data.farmer.full_name} delivered ${data.crop.name.toLowerCase()} at ${data.delivery_location} on ${formatDate(data.delivery_date)}.`}
        actions={<DeliveryActionButtons delivery={data} />}
      />

      {timeline.isPending ? (
        <Skeleton className="h-24" />
      ) : timeline.error ? (
        <div className="rounded-xl border bg-card shadow-xs">
          <ErrorState error={timeline.error} onRetry={() => void timeline.refetch()} />
        </div>
      ) : (
        <ProcessingTimeline stages={deliveryStages(data.status, timeline.data)} />
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <DeliveryInformation delivery={data} linkFarmer={user?.role !== 'QUALITY_INSPECTOR'} />
          <WeighingSection reference={data.delivery_reference} />
          <AssessmentSection reference={data.delivery_reference} />
        </div>
        <div className="grid gap-4">
          <WarehouseSection reference={data.delivery_reference} />
          {isAdmin ? <PaymentSection delivery={data} /> : null}
          <DetailCard title="Status history" icon={<History />}>
            {timeline.data && timeline.data.length > 0 ? (
              <ol className="px-5 py-3">
                {[...timeline.data].reverse().map((change, index) => (
                  <li key={`${change.to_status}-${index}`} className="border-l-2 border-border py-2 pl-4 text-sm">
                    <div>
                      <span className="font-medium">{statusLabel(change.to_status)}</span>
                      {change.from_status ? (
                        <span className="text-muted-foreground"> from {statusLabel(change.from_status)}</span>
                      ) : null}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatDateTime(change.changed_at)} · {change.changed_by.full_name}
                    </div>
                    {change.note ? (
                      <p className="mt-1 rounded-md bg-secondary px-2 py-1 text-xs text-neutral-ink">{change.note}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState title="No status changes recorded" />
            )}
          </DetailCard>
        </div>
      </div>
    </>
  )
}
