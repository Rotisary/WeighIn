import { Ban, Pencil, Sprout } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'

import { UNIT_LABELS, useCrop } from '@/api/crops'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { DetailCard, DetailList } from '@/components/DetailCard'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { ActiveBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'

import { DeactivateCropDialog } from './DeactivateCropDialog'

export default function CropDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const crop = useCrop(id)
  const [deactivating, setDeactivating] = useState(false)

  if (crop.isPending) {
    return <DetailSkeleton />
  }
  if (crop.error) {
    return (
      <>
        <BackLink to="/crops" label="Back to crop types" />
        <DetailError error={crop.error} noun="crop" onRetry={() => void crop.refetch()} />
      </>
    )
  }

  const data = crop.data
  return (
    <>
      <BackLink to="/crops" label="Back to crop types" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {data.name}
            <ActiveBadge isActive={data.is_active} />
          </span>
        }
        description={data.category}
        actions={
          isAdmin ? (
            <>
              {data.is_active ? (
                <Button variant="outline" onClick={() => setDeactivating(true)}>
                  <Ban aria-hidden="true" />
                  Deactivate
                </Button>
              ) : null}
              <Button asChild>
                <Link to={`/crops/${data.id}/edit`}>
                  <Pencil aria-hidden="true" />
                  Edit crop
                </Link>
              </Button>
            </>
          ) : null
        }
      />
      <DetailCard title="Crop details" icon={<Sprout />} className="max-w-3xl">
        <DetailList
          items={[
            ['Name', data.name],
            ['Category', data.category],
            ['Default unit', UNIT_LABELS[data.default_unit ?? 'KG'] ?? data.default_unit],
            ['Description', data.description],
            ['Status', <ActiveBadge key="status" isActive={data.is_active} />],
            ['Added on', formatDate(data.created_at)],
            ['Last updated', formatDate(data.updated_at)],
          ]}
        />
      </DetailCard>
      <DeactivateCropDialog crop={deactivating ? data : null} onClose={() => setDeactivating(false)} />
    </>
  )
}
