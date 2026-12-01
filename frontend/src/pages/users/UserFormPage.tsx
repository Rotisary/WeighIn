import { zodResolver } from '@hookform/resolvers/zod'
import { Ban, LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import type { User } from '@/api/auth'
import { useCreateUser, useUpdateUser, useUser } from '@/api/users'
import { ROLE_LABELS, type Role } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
import { BackLink } from '@/components/BackLink'
import { FormError, SelectField, TextField } from '@/components/FormFields'
import { DetailError, DetailSkeleton } from '@/components/PageStates'
import { PageHeader } from '@/components/PageHeader'
import { ActiveBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import { applyApiErrors } from '@/lib/forms'

import { DeactivateUserDialog } from './DeactivateUserDialog'

const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))

function userSchema(isNew: boolean) {
  return z.object({
    first_name: z.string().trim().min(1, 'Enter the first name.'),
    last_name: z.string().trim().min(1, 'Enter the last name.'),
    email: z.string().trim().min(1, 'Enter the email address.').pipe(z.email('Enter a valid email address.')),
    role: z.string().min(1, 'Choose a role.'),
    // Django's password rules are checked by the API; its messages appear under this field.
    password: isNew ? z.string().min(1, 'Enter an initial password.') : z.string(),
  })
}

type UserValues = z.infer<ReturnType<typeof userSchema>>

const FIELDS = ['first_name', 'last_name', 'email', 'role', 'password'] as const

function UserForm({ user }: { user?: User }) {
  const navigate = useNavigate()
  const { user: me } = useAuth()
  const create = useCreateUser()
  const update = useUpdateUser(user?.id ?? 0)
  const isSelf = user !== undefined && user.id === me?.id
  const form = useForm<UserValues>({
    resolver: zodResolver(userSchema(user === undefined)),
    defaultValues: {
      first_name: user?.first_name ?? '',
      last_name: user?.last_name ?? '',
      email: user?.email ?? '',
      role: user?.role ?? '',
      password: '',
    },
  })

  async function onSubmit(values: UserValues) {
    const details = {
      first_name: values.first_name,
      last_name: values.last_name,
      email: values.email,
      role: values.role as Role,
    }
    try {
      const saved = user
        ? await update.mutateAsync(details)
        : await create.mutateAsync({ ...details, password: values.password })
      const name = `${saved.first_name} ${saved.last_name}`
      toast.success(user ? `${name} was saved.` : `${name} was added as ${ROLE_LABELS[saved.role]}.`)
      navigate('/users')
    } catch (error) {
      const message = applyApiErrors(error, form.setError, FIELDS)
      if (message) {
        form.setError('root.server', { message })
      }
    }
  }

  const isSubmitting = form.formState.isSubmitting

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        noValidate
        className="grid max-w-3xl gap-5 rounded-xl border bg-card p-5 shadow-xs sm:p-6"
      >
        <FormError message={form.formState.errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="first_name" label="First name" required autoComplete="off" />
          <TextField control={form.control} name="last_name" label="Last name" required autoComplete="off" />
          <TextField
            control={form.control}
            name="email"
            label="Email"
            required
            type="email"
            autoComplete="off"
            hint="Used to sign in. Emails are unique."
          />
          <SelectField
            control={form.control}
            name="role"
            label="Role"
            required
            options={ROLE_OPTIONS}
            placeholder="Choose a role"
            disabled={isSelf}
            hint={isSelf ? 'Another administrator must change your own role.' : 'Decides which pages and actions they get.'}
          />
          {user ? null : (
            <TextField
              control={form.control}
              name="password"
              label="Initial password"
              required
              type="password"
              autoComplete="new-password"
              hint="Share it with them privately; they can change it in Settings."
            />
          )}
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-5">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
            {user ? 'Save changes' : 'Add user'}
          </Button>
          <Button asChild variant="outline">
            <Link to="/users">Cancel</Link>
          </Button>
        </div>
      </form>
    </Form>
  )
}

export function NewUserPage() {
  return (
    <>
      <BackLink to="/users" label="Back to users" />
      <PageHeader title="Add user" description="New accounts are active and can sign in straight away." />
      <UserForm />
    </>
  )
}

export function EditUserPage() {
  const id = Number(useParams().id)
  const { user: me } = useAuth()
  const user = useUser(id)
  const [deactivating, setDeactivating] = useState(false)

  if (user.isPending) {
    return <DetailSkeleton />
  }
  if (user.error) {
    return (
      <>
        <BackLink to="/users" label="Back to users" />
        <DetailError error={user.error} noun="user" onRetry={() => void user.refetch()} />
      </>
    )
  }
  const data = user.data
  return (
    <>
      <BackLink to="/users" label="Back to users" />
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {`Edit ${data.first_name} ${data.last_name}`}
            <ActiveBadge isActive={data.is_active} />
          </span>
        }
        description={`${ROLE_LABELS[data.role]} · ${data.email}`}
        actions={
          data.is_active && data.id !== me?.id ? (
            <Button variant="outline" onClick={() => setDeactivating(true)}>
              <Ban aria-hidden="true" />
              Deactivate
            </Button>
          ) : null
        }
      />
      <UserForm key={data.updated_at} user={data} />
      <DeactivateUserDialog user={deactivating ? data : null} onClose={() => setDeactivating(false)} />
    </>
  )
}
