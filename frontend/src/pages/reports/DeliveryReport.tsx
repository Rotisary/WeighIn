import { Download, FileText, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { useCrops } from '@/api/crops'
import { DELIVERY_STATUSES } from '@/api/deliveries'
import { useFarmer } from '@/api/farmers'
import { downloadDeliveryReport, reportWarehouseName, useDeliveryReport, type DeliveryReportRow } from '@/api/reports'
import { DataTable, type Column } from '@/components/DataTable'
import { FarmerPicker } from '@/components/FarmerPicker'
import { FilterChips, FilterSelect, ListToolbar, type Chip } from '@/components/ListToolbar'
import { Pagination } from '@/components/Pagination'
import { EmptyState, errorMessage } from '@/components/States'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatKg } from '@/lib/format'
import { statusLabel } from '@/lib/status'
import { useListParams } from '@/lib/useListParams'

const FILTERS = ['date_from', 'date_to', 'farmer', 'crop', 'status'] as const
const STATUS_OPTIONS = DELIVERY_STATUSES.map((status) => ({ value: status, label: statusLabel(status) }))

const dash = <span className="text-faint">-</span>

const COLUMNS: Column<DeliveryReportRow>[] = [
  {
    key: 'reference',
    header: 'Reference',
    cell: (row) => (
      <Link to={`/deliveries/${row.delivery_reference}`} className="font-medium text-primary hover:underline">
        {row.delivery_reference}
      </Link>
    ),
  },
  {
    key: 'farmer',
    header: 'Farmer',
    cell: (row) => (
      <span className="flex flex-col">
        <span>{row.farmer.full_name}</span>
        <span className="text-xs text-muted-foreground">{row.farmer.farmer_code}</span>
      </span>
    ),
  },
  { key: 'crop', header: 'Crop', cell: (row) => row.crop.name },
  { key: 'date', header: 'Delivery date', cell: (row) => formatDate(row.delivery_date) },
  { key: 'net', header: 'Net weight', align: 'right', cell: (row) => (row.net_weight ? formatKg(row.net_weight) : dash) },
  {
    key: 'result',
    header: 'Inspection',
    cell: (row) => (row.assessment_result ? <StatusBadge status={row.assessment_result} /> : dash),
  },
  { key: 'status', header: 'Status', cell: (row) => <StatusBadge status={row.status} /> },
  { key: 'warehouse', header: 'Warehouse', cell: (row) => reportWarehouseName(row) ?? dash },
  { key: 'payment', header: 'Payment', cell: (row) => (row.payment_status ? <StatusBadge status={row.payment_status} /> : dash) },
]

export function DeliveryReport() {
  const list = useListParams(FILTERS)
  const report = useDeliveryReport(list.query)
  const crops = useCrops({ page_size: 100 })
  const farmerId = Number(list.filters.farmer) || 0
  const farmer = useFarmer(farmerId, farmerId > 0)
  const [exporting, setExporting] = useState(false)
  const cropOptions = (crops.data?.results ?? []).map((crop) => ({ value: String(crop.id), label: crop.name }))

  const chips: Chip[] = []
  if (list.filters.date_from) {
    chips.push({ key: 'date_from', label: `From ${formatDate(list.filters.date_from)}`, onRemove: () => list.setFilter('date_from', '') })
  }
  if (list.filters.date_to) {
    chips.push({ key: 'date_to', label: `To ${formatDate(list.filters.date_to)}`, onRemove: () => list.setFilter('date_to', '') })
  }
  if (list.filters.farmer) {
    chips.push({
      key: 'farmer',
      label: `Farmer: ${farmer.data?.full_name ?? list.filters.farmer}`,
      onRemove: () => list.setFilter('farmer', ''),
    })
  }
  if (list.filters.crop) {
    const name = cropOptions.find((option) => option.value === list.filters.crop)?.label ?? list.filters.crop
    chips.push({ key: 'crop', label: `Crop: ${name}`, onRemove: () => list.setFilter('crop', '') })
  }
  if (list.filters.status) {
    chips.push({ key: 'status', label: `Status: ${statusLabel(list.filters.status)}`, onRemove: () => list.setFilter('status', '') })
  }

  async function exportCsv() {
    setExporting(true)
    try {
      const filters = Object.fromEntries(Object.entries(list.query).filter(([key]) => key !== 'page'))
      await downloadDeliveryReport(filters)
      toast.success('The delivery report was downloaded.')
    } catch (error) {
      toast.error(errorMessage(error))
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="rounded-xl border bg-card shadow-xs">
      <ListToolbar>
        <div className="flex items-center gap-2">
          <Input
            type="date"
            aria-label="Delivered from"
            className="w-38"
            value={list.filters.date_from}
            onChange={(event) => list.setFilter('date_from', event.target.value)}
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Input
            type="date"
            aria-label="Delivered to"
            className="w-38"
            value={list.filters.date_to}
            onChange={(event) => list.setFilter('date_to', event.target.value)}
          />
        </div>
        {list.filters.farmer ? null : (
          <div className="w-full sm:w-56">
            <FarmerPicker
              aria-label="Filter by farmer"
              placeholder="Farmer"
              value={null}
              onChange={(picked) => list.setFilter('farmer', picked ? String(picked.id) : '')}
            />
          </div>
        )}
        <FilterSelect label="Crop" value={list.filters.crop} options={cropOptions} onChange={(value) => list.setFilter('crop', value)} className="w-36" />
        <FilterSelect label="Status" value={list.filters.status} options={STATUS_OPTIONS} onChange={(value) => list.setFilter('status', value)} className="w-44" />
        <Button variant="outline" className="ml-auto" onClick={() => void exportCsv()} disabled={exporting}>
          {exporting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          Export CSV
        </Button>
      </ListToolbar>
      <FilterChips chips={chips} onClearAll={list.clearAll} />
      <DataTable
        label="Delivery report"
        columns={COLUMNS}
        rows={report.data?.results}
        rowKey={(row) => row.delivery_reference}
        isLoading={report.isPending}
        error={report.error}
        onRetry={() => void report.refetch()}
        empty={
          <EmptyState
            icon={<FileText aria-hidden="true" />}
            title={chips.length > 0 ? 'No deliveries match these filters' : 'No deliveries yet'}
            description={chips.length > 0 ? 'Try a wider date range or remove a filter.' : 'Deliveries appear here once they are registered.'}
          />
        }
      />
      <Pagination page={list.page} count={report.data?.count ?? 0} noun="deliveries" onPageChange={list.setPage} />
    </section>
  )
}
