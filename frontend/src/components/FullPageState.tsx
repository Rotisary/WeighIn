import type { ReactNode } from 'react'

interface FullPageStateProps {
  icon: ReactNode
  title: string
  message?: string
  action?: ReactNode
}

/** A centred card for whole-page states: loading, errors, access denied. */
export function FullPageState({ icon, title, message, action }: FullPageStateProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6">
      <section
        className="flex w-full max-w-md flex-col items-center rounded-xl border bg-card p-8 text-center shadow-xs"
        aria-live="polite"
      >
        <span className="grid size-10 place-items-center rounded-full bg-secondary text-muted-foreground [&_svg]:size-5">
          {icon}
        </span>
        <h1 className="mt-4 text-lg font-semibold">{title}</h1>
        {message ? <p className="mt-2 text-sm text-muted-foreground">{message}</p> : null}
        {action ? <div className="mt-6">{action}</div> : null}
      </section>
    </div>
  )
}
