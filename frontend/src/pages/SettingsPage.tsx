import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { CircleAlert, LoaderCircle } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { changePassword } from '@/api/auth'
import { ROLE_LABELS } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
import { PageHeader } from '@/components/PageHeader'
import { UserAvatar } from '@/components/UserAvatar'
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
import { formatDate } from '@/lib/format'

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    new_password: z.string().min(1, 'Enter a new password.'),
    confirm_password: z.string().min(1, 'Repeat the new password.'),
  })
  .refine((values) => values.new_password === values.confirm_password, {
    path: ['confirm_password'],
    message: 'The new passwords do not match.',
  })

type PasswordValues = z.infer<typeof passwordSchema>

const EMPTY_PASSWORDS: PasswordValues = {
  current_password: '',
  new_password: '',
  confirm_password: '',
}

const PASSWORD_FIELDS = [
  { name: 'current_password', label: 'Current password', autoComplete: 'current-password' },
  { name: 'new_password', label: 'New password', autoComplete: 'new-password' },
  { name: 'confirm_password', label: 'Confirm new password', autoComplete: 'new-password' },
] as const

export default function SettingsPage() {
  const { user } = useAuth()
  const form = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: EMPTY_PASSWORDS,
  })
  const change = useMutation({ mutationFn: changePassword })

  if (!user) {
    return null
  }

  async function onSubmit(values: PasswordValues) {
    try {
      await change.mutateAsync({
        current_password: values.current_password,
        new_password: values.new_password,
      })
      toast.success('Password changed.')
      form.reset(EMPTY_PASSWORDS)
    } catch (error) {
      const message = applyApiErrors(error, form.setError, ['current_password', 'new_password'])
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const formError = form.formState.errors.root?.server?.message

  return (
    <>
      <PageHeader title="Settings" description="Your account details and password." />

      <div className="grid max-w-4xl gap-4 lg:grid-cols-2">
        <section className="rounded-xl border bg-card shadow-xs" aria-labelledby="profile-heading">
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <UserAvatar user={user} className="size-10 text-sm" />
            <div className="min-w-0">
              <h2 id="profile-heading" className="truncate text-base font-semibold">
                {user.first_name} {user.last_name}
              </h2>
              <p className="truncate text-sm text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <dl className="grid grid-cols-[140px_1fr] gap-x-4 gap-y-3 px-5 py-4 text-sm">
            <dt className="text-muted-foreground">Role</dt>
            <dd className="font-medium">{ROLE_LABELS[user.role]}</dd>
            <dt className="text-muted-foreground">Account status</dt>
            <dd className="font-medium">{user.is_active ? 'Active' : 'Deactivated'}</dd>
            <dt className="text-muted-foreground">Member since</dt>
            <dd className="font-medium">{formatDate(user.created_at)}</dd>
          </dl>
          <p className="border-t px-5 py-3 text-xs text-muted-foreground">
            An administrator manages your name, email and role.
          </p>
        </section>

        <section className="rounded-xl border bg-card shadow-xs" aria-labelledby="password-heading">
          <div className="border-b px-5 py-4">
            <h2 id="password-heading" className="text-base font-semibold">
              Change password
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You stay signed in after changing it.
            </p>
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4 px-5 py-4">
              {formError ? (
                <p
                  role="alert"
                  className="flex items-start gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger-ink"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {formError}
                </p>
              ) : null}
              {PASSWORD_FIELDS.map((item) => (
                <FormField
                  key={item.name}
                  control={form.control}
                  name={item.name}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel required>{item.label}</FormLabel>
                      <FormControl>
                        <Input
                          type="password"
                          autoComplete={item.autoComplete}
                          aria-required="true"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              ))}
              <div>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting ? (
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                  ) : null}
                  {form.formState.isSubmitting ? 'Changing password...' : 'Change password'}
                </Button>
              </div>
            </form>
          </Form>
        </section>
      </div>
    </>
  )
}
