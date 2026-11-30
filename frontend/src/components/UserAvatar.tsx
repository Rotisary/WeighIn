import type { User } from '@/api/auth'
import { cn } from '@/lib/utils'

export function initials(user: Pick<User, 'first_name' | 'last_name' | 'email'>): string {
  const letters = `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.trim()
  return (letters || user.email.charAt(0)).toUpperCase()
}

export function UserAvatar({ user, className }: { user: User; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground',
        className,
      )}
    >
      {initials(user)}
    </span>
  )
}
