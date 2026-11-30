import { ArrowLeft, SearchX } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <section className="flex w-full max-w-md flex-col items-center rounded-xl border bg-card p-8 text-center shadow-xs">
        <span className="grid size-10 place-items-center rounded-full bg-secondary text-muted-foreground">
          <SearchX className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you asked for does not exist or has moved.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/">
            <ArrowLeft aria-hidden="true" />
            Back to start
          </Link>
        </Button>
      </section>
    </main>
  )
}
