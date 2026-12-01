import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts'

import type { DashboardOverview } from '@/api/dashboard'
import { EmptyState } from '@/components/States'
import { Button } from '@/components/ui/button'
import { ChartContainer, ChartTooltipContent } from '@/components/ui/chart'
import { formatCount, formatDate, formatKg } from '@/lib/format'
import { statusLabel, statusTone, TONE_FILLS } from '@/lib/status'

type DateRow = DashboardOverview['by_date'][number]
type StatusRow = DashboardOverview['by_status'][number]
type CropRow = DashboardOverview['by_crop'][number]

const AXIS = { stroke: 'var(--border)', tickLine: false, tick: { fill: 'var(--muted-foreground)' } }
const shortDate = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short' })

export function ChartCard({
  title,
  description,
  actions,
  children,
}: {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="min-w-0 rounded-xl border bg-card shadow-xs" aria-label={title}>
      <div className="flex flex-wrap items-start gap-3 px-5 pt-4">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="ml-auto flex gap-1">{actions}</div> : null}
      </div>
      <div className="px-5 pt-3 pb-5">{children}</div>
    </section>
  )
}

/** The chart's numbers for screen readers (the SVG itself is hidden from them). */
function SummaryTable({ caption, headers, rows }: { caption: string; headers: string[]; rows: string[][] }) {
  return (
    <table className="sr-only">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {headers.map((header) => (
            <th key={header} scope="col">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row[0]}>
            {row.map((cell, index) => (
              <td key={index}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

const NO_DELIVERIES = <EmptyState title="No deliveries in this period" description="Choose another period or All time." />

export function DeliveriesOverTimeChart({ rows }: { rows: DateRow[] }) {
  const [measure, setMeasure] = useState<'count' | 'weight'>('count')
  const data = rows.map((row) => ({
    ...row,
    label: shortDate.format(new Date(`${row.delivery_date}T00:00:00`)),
    weight: Number(row.quantity_received),
  }))

  const toggle = (
    <>
      <Button
        size="sm"
        variant={measure === 'count' ? 'secondary' : 'ghost'}
        aria-pressed={measure === 'count'}
        onClick={() => setMeasure('count')}
      >
        Count
      </Button>
      <Button
        size="sm"
        variant={measure === 'weight' ? 'secondary' : 'ghost'}
        aria-pressed={measure === 'weight'}
        onClick={() => setMeasure('weight')}
      >
        Net weight
      </Button>
    </>
  )

  return (
    <ChartCard title="Deliveries over time" description="Per delivery date" actions={rows.length > 0 ? toggle : null}>
      {rows.length === 0 ? (
        NO_DELIVERIES
      ) : (
        <>
          <ChartContainer>
            <BarChart data={data} margin={{ left: -8, right: 4, top: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" {...AXIS} />
              <YAxis {...AXIS} allowDecimals={measure === 'weight'} width={56} />
              <Tooltip
                cursor={{ fill: 'var(--accent)' }}
                content={(props) => (
                  <ChartTooltipContent<DateRow>
                    {...props}
                    title={(row) => formatDate(row.delivery_date)}
                    lines={(row) => [
                      ['Deliveries', formatCount(row.delivery_count)],
                      ['Net weight', formatKg(row.quantity_received)],
                    ]}
                  />
                )}
              />
              <Bar dataKey={measure === 'count' ? 'delivery_count' : 'weight'} fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
          </ChartContainer>
          <SummaryTable
            caption="Deliveries per delivery date"
            headers={['Date', 'Deliveries', 'Net weight']}
            rows={rows.map((row) => [formatDate(row.delivery_date), formatCount(row.delivery_count), formatKg(row.quantity_received)])}
          />
        </>
      )}
    </ChartCard>
  )
}

export function StatusChart({ rows }: { rows: StatusRow[] }) {
  const total = rows.reduce((sum, row) => sum + row.count, 0)
  const data = rows.map((row) => ({ ...row, label: statusLabel(row.status) }))
  return (
    <ChartCard
      title="Delivery status"
      description={total > 0 ? `Current status of the ${formatCount(total)} deliveries` : undefined}
    >
      {total === 0 ? (
        NO_DELIVERIES
      ) : (
        <>
          <ChartContainer className="h-40">
            <BarChart data={data} margin={{ left: -8, right: 4, top: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" hide />
              <YAxis {...AXIS} allowDecimals={false} width={40} />
              <Tooltip
                cursor={{ fill: 'var(--accent)' }}
                content={(props) => (
                  <ChartTooltipContent<StatusRow>
                    {...props}
                    title={(row) => statusLabel(row.status)}
                    lines={(row) => [['Deliveries', formatCount(row.count)]]}
                  />
                )}
              />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={32}>
                {data.map((row) => (
                  <Cell key={row.status} fill={TONE_FILLS[statusTone(row.status)]} />
                ))}
              </Bar>
            </BarChart>
          </ChartContainer>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm" aria-label="Deliveries by status">
            {rows.map((row) => (
              <li key={row.status} className="flex items-center gap-2">
                <svg className="size-2.5 shrink-0" viewBox="0 0 10 10" aria-hidden="true">
                  <circle cx="5" cy="5" r="5" fill={TONE_FILLS[statusTone(row.status)]} />
                </svg>
                <span className="min-w-0 flex-1 truncate">{statusLabel(row.status)}</span>
                <span className={row.count === 0 ? 'text-faint tabular-nums' : 'font-medium tabular-nums'}>
                  {formatCount(row.count)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </ChartCard>
  )
}

export function CropChart({ rows }: { rows: CropRow[] }) {
  const data = rows.map((row) => ({ ...row, name: row.crop.name, weight: Number(row.quantity_received) }))
  return (
    <ChartCard title="Quantity received by crop" description="Net weight of weighed deliveries in this period">
      {rows.length === 0 ? (
        NO_DELIVERIES
      ) : (
        <>
          <ChartContainer className="h-56">
            <BarChart data={data} layout="vertical" margin={{ left: 0, right: 12 }}>
              <CartesianGrid horizontal={false} stroke="var(--chart-grid)" />
              <XAxis type="number" {...AXIS} />
              <YAxis type="category" dataKey="name" {...AXIS} width={80} />
              <Tooltip
                cursor={{ fill: 'var(--accent)' }}
                content={(props) => (
                  <ChartTooltipContent<CropRow>
                    {...props}
                    title={(row) => row.crop.name}
                    lines={(row) => [
                      ['Deliveries', formatCount(row.delivery_count)],
                      ['Received', formatKg(row.quantity_received)],
                      ['Accepted', formatKg(row.quantity_accepted)],
                    ]}
                  />
                )}
              />
              <Bar dataKey="weight" fill="var(--chart-2)" radius={[0, 4, 4, 0]} maxBarSize={28} />
            </BarChart>
          </ChartContainer>
          <SummaryTable
            caption="Quantity received by crop"
            headers={['Crop', 'Deliveries', 'Received', 'Accepted']}
            rows={rows.map((row) => [
              row.crop.name,
              formatCount(row.delivery_count),
              formatKg(row.quantity_received),
              formatKg(row.quantity_accepted),
            ])}
          />
        </>
      )}
    </ChartCard>
  )
}
