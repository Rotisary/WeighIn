import { CircleCheck, Receipt, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { usePayment } from '@/api/payments'
import { BackLink } from '@/components/BackLink'
import { DetailCard, DetailList } from '@/components/DetailCard'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate, formatKg, formatNaira } from '@/lib/format'

import { MarkPaidDialog } from './MarkPaidDialog'

export default function PaymentDetailPage() {
  const reference = useParams().reference ?? ''
  const payment = usePayment(reference)
  const [markingPaid, setMarkingPaid] = useState(false)

  if (payment.isPending) {
    return <DetailSkeleton />
  }
  if (payment.error) {
    return (
      <>
        <BackLink to="/payments" label="Back to payments" />
        <DetailError error={payment.error} noun="payment" onRetry={() => void payment.refetch()} />
      </>
    )
  }

  const data = payment.data
  const isPending = data.status === 'PENDING'
  return (
    <>
      <BackLink to="/payments" label="Back to payments" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.payment_reference}
            <StatusBadge status={data.status} />
          </span>
        }
        description={
          isPending
            ? `${formatNaira(data.total_amount)} owed to ${data.farmer.full_name}.`
            : `${formatNaira(data.total_amount)} paid to ${data.farmer.full_name} on ${formatDate(data.payment_date)}.`
        }
        actions={
          isPending ? (
            <Button onClick={() => setMarkingPaid(true)}>
              <CircleCheck aria-hidden="true" />
              Mark as paid
            </Button>
          ) : null
        }
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <DetailCard title="Payment" icon={<Receipt />}>
          <DetailList
            items={[
              ['Reference', data.payment_reference],
              [
                'Delivery',
                <Link key="delivery" to={`/deliveries/${data.delivery_reference}`} className="text-primary hover:underline">
                  {data.delivery_reference}
                </Link>,
              ],
              ['Accepted quantity', formatKg(data.accepted_quantity)],
              ['Price per kg', formatNaira(data.price_per_unit)],
              ['Total amount', formatNaira(data.total_amount)],
              ['Status', <StatusBadge key="status" status={data.status} />],
              ['Payment date', formatDate(data.payment_date)],
              ['Remarks', data.remarks],
            ]}
          />
        </DetailCard>
        <DetailCard title="Farmer and record" icon={<UserRound />}>
          <DetailList
            items={[
              [
                'Farmer',
                <Link key="farmer" to={`/farmers/${data.farmer.id}`} className="text-primary hover:underline">
                  {data.farmer.full_name}
                </Link>,
              ],
              ['Farmer code', data.farmer.farmer_code],
              ['Phone number', data.farmer.phone_number],
              ['Created by', data.created_by.full_name],
              ['Created on', formatDate(data.created_at)],
              ['Last updated', formatDate(data.updated_at)],
            ]}
          />
        </DetailCard>
      </div>
      <MarkPaidDialog payment={markingPaid ? data : null} onClose={() => setMarkingPaid(false)} />
    </>
  )
}
