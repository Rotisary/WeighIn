import { zodResolver } from '@hookform/resolvers/zod'
import { CircleAlert, Info, LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { safeNextPath } from '@/auth/redirect'
import { hasSession } from '@/auth/tokens'
import { useAuth } from '@/auth/useAuth'
import { BrandMark } from '@/components/BrandMark'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { applyApiErrors } from '@/lib/forms'

const BAD_CREDENTIALS = 'Email or password is incorrect, or the account is deactivated.'

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Enter your email address.')
    .pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.'),
})

type LoginValues = z.infer<typeof loginSchema>

export default function LoginPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const nextPath = safeNextPath(params.get('next'))
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  if (hasSession()) {
    return <Navigate to={nextPath} replace />
  }

  async function onSubmit(values: LoginValues) {
    try {
      await signIn(values.email, values.password)
      navigate(nextPath, { replace: true })
    } catch (error) {
      const message =
        error instanceof ApiError && error.status === 401
          ? BAD_CREDENTIALS
          : applyApiErrors(error, form.setError, ['email', 'password'])
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const formError = form.formState.errors.root?.server?.message
  const isSubmitting = form.formState.isSubmitting

  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <section className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <BrandMark className="size-10 [&_svg]:size-5" />
          <span className="text-xl font-semibold tracking-tight">WeighIn</span>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-xs">
          <h1 className="text-lg font-semibold">Sign in to WeighIn</h1>
          <p className="mt-1 text-sm text-muted-foreground">Use your staff account.</p>

          {params.get('reason') === 'expired' ? (
            <p className="mt-4 flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-ink">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Your session expired. Sign in again.
            </p>
          ) : null}

          {formError ? (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-ink"
            >
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {formError}
            </p>
          ) : null}

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-5 grid gap-4">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Email</FormLabel>
                    <FormControl>
                      <Input type="email" autoComplete="username" aria-required="true" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Password</FormLabel>
                    <FormControl>
                      <Input
                        type="password"
                        autoComplete="current-password"
                        aria-required="true"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
                {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
                {isSubmitting ? 'Signing in...' : 'Sign in'}
              </Button>
            </form>
          </Form>
        </div>
      </section>
    </main>
  )
}
