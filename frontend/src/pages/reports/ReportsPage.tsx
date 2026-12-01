import { NavLink, Navigate, useParams } from 'react-router'

import { PageHeader } from '@/components/PageHeader'
import { cn } from '@/lib/utils'

import { InventoryReport } from '../inventory/InventoryPage'
import { DeliveryReport } from './DeliveryReport'
import { PaymentReport } from './PaymentReport'

const REPORTS = [
  {
    key: 'deliveries',
    label: 'Deliveries',
    description: 'Every delivery with the outcome of each workflow step, oldest delivery date first. Export it as CSV.',
  },
  { key: 'payments', label: 'Payments', description: 'Payment records with their outstanding and completed totals.' },
  {
    key: 'inventory',
    label: 'Inventory',
    description: 'Produce in storage per warehouse, grouped by crop. Rejected and returned deliveries are never counted.',
  },
] as const

export default function ReportsPage() {
  const key = useParams().report
  const report = REPORTS.find((item) => item.key === key)
  if (!report) {
    return <Navigate to="/reports/deliveries" replace />
  }

  return (
    <>
      <PageHeader title="Reports" description={report.description} />
      <nav aria-label="Reports" className="-mt-1 flex gap-1 border-b">
        {REPORTS.map((item) => (
          <NavLink
            key={item.key}
            to={`/reports/${item.key}`}
            className={({ isActive }) =>
              cn(
                '-mb-px border-b-2 px-3 py-2 text-sm font-medium focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
                isActive ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground',
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      {report.key === 'deliveries' ? <DeliveryReport /> : null}
      {report.key === 'payments' ? <PaymentReport /> : null}
      {report.key === 'inventory' ? <InventoryReport /> : null}
    </>
  )
}
