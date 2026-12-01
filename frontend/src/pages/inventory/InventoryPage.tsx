import { Boxes, Sprout } from 'lucide-react'
import { Link } from 'react-router'

import { useCrops } from '@/api/crops'
import { useInventoryReport, useWarehouses, type InventoryLine } from '@/api/warehouses'
import { DataTable, type Column } from '@/components/DataTable'
import { DetailCard } from '@/components/DetailCard'
import { FilterChips, FilterSelect, ListToolbar, type Chip } from '@/components/ListToolbar'
import { PageHeader } from '@/components/PageHeader'
import { EmptyState, ErrorState } from '@/components/States'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatKg } from '@/lib/format'
import { useListParams } from '@/lib/useListParams'

const FILTERS = ['warehouse', 'crop'] as const

interface CropGroup {
  crop: InventoryLine['crop']
  lines: InventoryLine[]
}

/** The API lists stock per warehouse; the page shows it per crop, crops in name order. */
function groupByCrop(lines: InventoryLine[]): CropGroup[] {
  const groups = new Map<number, CropGroup>()
  for (const line of lines) {
    const group = groups.get(line.crop.id)
    if (group) {
      group.lines.push(line)
    } else {
      groups.set(line.crop.id, { crop: line.crop, lines: [line] })
    }
  }
  return [...groups.values()].sort((a, b) => a.crop.name.localeCompare(b.crop.name))
}

const COLUMNS: Column<InventoryLine>[] = [
  {
    key: 'warehouse',
    header: 'Warehouse',
    cell: (line) => (
      <Link to={`/warehouses/${line.warehouse.id}`} className="font-medium text-primary hover:underline">
        {line.warehouse.name}
      </Link>
    ),
  },
  { key: 'quantity', header: 'Stored quantity', align: 'right', cell: (line) => formatKg(line.total_quantity) },
]

/** Stock per warehouse, grouped by crop, with warehouse and crop filters (also the Reports inventory tab). */
export function InventoryReport() {
  const list = useListParams(FILTERS)
  const inventory = useInventoryReport(list.query)
  const warehouses = useWarehouses({ page_size: 100 })
  const crops = useCrops({ page_size: 100 })

  const warehouseOptions = (warehouses.data?.results ?? []).map((w) => ({ value: String(w.id), label: w.name }))
  const cropOptions = (crops.data?.results ?? []).map((crop) => ({ value: String(crop.id), label: crop.name }))

  const chips: Chip[] = []
  if (list.filters.warehouse) {
    const name =
      warehouseOptions.find((option) => option.value === list.filters.warehouse)?.label ?? list.filters.warehouse
    chips.push({ key: 'warehouse', label: `Warehouse: ${name}`, onRemove: () => list.setFilter('warehouse', '') })
  }
  if (list.filters.crop) {
    const name = cropOptions.find((option) => option.value === list.filters.crop)?.label ?? list.filters.crop
    chips.push({ key: 'crop', label: `Crop: ${name}`, onRemove: () => list.setFilter('crop', '') })
  }

  let body
  if (inventory.isPending) {
    body = <Skeleton className="h-40 w-full rounded-xl" />
  } else if (inventory.error) {
    body = (
      <section className="rounded-xl border bg-card shadow-xs">
        <ErrorState error={inventory.error} onRetry={() => void inventory.refetch()} />
      </section>
    )
  } else if (inventory.data.length === 0) {
    body = (
      <section className="rounded-xl border bg-card shadow-xs">
        {chips.length > 0 ? (
          <EmptyState
            title="Nothing stored matches these filters"
            description="Try another warehouse or crop."
            action={
              <Button variant="outline" size="sm" onClick={list.clearAll}>
                Clear filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Boxes aria-hidden="true" />}
            title="Nothing stored yet"
            description="Stored produce appears here once accepted deliveries go through warehouse intake."
          />
        )}
      </section>
    )
  } else {
    body = groupByCrop(inventory.data).map((group) => (
      <DetailCard key={group.crop.id} title={group.crop.name} icon={<Sprout />}>
        <DataTable
          label={`${group.crop.name} stock`}
          columns={COLUMNS}
          rows={group.lines}
          rowKey={(line) => line.warehouse.id}
          isLoading={false}
          error={null}
          empty={null}
        />
      </DetailCard>
    ))
  }

  return (
    <>
      <section className="rounded-xl border bg-card shadow-xs">
        <ListToolbar>
          <FilterSelect
            label="Warehouse"
            value={list.filters.warehouse}
            options={warehouseOptions}
            onChange={(value) => list.setFilter('warehouse', value)}
            className="w-48"
          />
          <FilterSelect
            label="Crop"
            value={list.filters.crop}
            options={cropOptions}
            onChange={(value) => list.setFilter('crop', value)}
          />
        </ListToolbar>
        <FilterChips chips={chips} onClearAll={list.clearAll} />
      </section>
      {body}
    </>
  )
}

export default function InventoryPage() {
  return (
    <>
      <PageHeader
        title="Inventory"
        description="Produce in storage, by crop and warehouse. Rejected and returned deliveries are never counted."
      />
      <InventoryReport />
    </>
  )
}
