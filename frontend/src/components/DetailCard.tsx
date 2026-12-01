import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

interface DetailCardProps {
  title: string
  icon?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}

/** A titled white card used on detail pages. */
export function DetailCard({ title, icon, actions, children, className }: DetailCardProps) {
  return (
    <section className={cn('min-w-0 rounded-xl border bg-card shadow-xs', className)}>
      <div className="flex items-center gap-3 border-b px-5 py-3.5">
        {icon ? (
          <span className="grid size-8 place-items-center rounded-md bg-accent text-accent-foreground [&_svg]:size-4">
            {icon}
          </span>
        ) : null}
        <h2 className="text-base font-semibold">{title}</h2>
        {actions ? <div className="ml-auto flex items-center gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  )
}

/** Label and value rows inside a card. Empty values show a dash. */
export function DetailList({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[minmax(120px,160px)_1fr] gap-x-4 gap-y-3 px-5 py-4 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 font-medium break-words">
            {value === '' || value === null || value === undefined ? (
              <span className="font-normal text-faint">-</span>
            ) : (
              value
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
