import { useMutation } from '@tanstack/react-query'
import { LoaderCircle, PlugZap, Scale } from 'lucide-react'
import { toast } from 'sonner'

import { getCurrentUser } from '@/api/auth'
import { Button } from '@/components/ui/button'

import { connectionMessage } from './connectionMessage'

// Temporary page for feature 16; feature 17 replaces "/" with the sign-in flow.
export default function StartPage() {
  const check = useMutation({
    mutationFn: getCurrentUser,
    onSettled: (_user, error) => {
      const message = connectionMessage(error)
      if (message.kind === 'success') {
        toast.success(message.text)
      } else {
        toast.error(message.text)
      }
    },
  })

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <section className="w-full max-w-md rounded-xl border bg-card p-8 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-md bg-primary text-primary-foreground">
            <Scale className="size-5" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">WeighIn</h1>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          Agricultural produce delivery and quality assessment.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Staff sign-in arrives in the next release.
        </p>
        <Button className="mt-6" onClick={() => check.mutate()} disabled={check.isPending}>
          {check.isPending ? (
            <LoaderCircle className="animate-spin" aria-hidden="true" />
          ) : (
            <PlugZap aria-hidden="true" />
          )}
          {check.isPending ? 'Checking...' : 'Check API connection'}
        </Button>
      </section>
    </main>
  )
}
