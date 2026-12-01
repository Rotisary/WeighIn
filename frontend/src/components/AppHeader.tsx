import { ChevronDown, ChevronRight, LogOut, Menu, Settings } from 'lucide-react'
import { Link, useMatches } from 'react-router'

import { ROLE_LABELS } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

import { UserAvatar } from './UserAvatar'

export interface RouteHandle {
  /** Breadcrumb labels for the page, for example ['System', 'Settings']. */
  crumb?: string[]
}

function useBreadcrumb(): string[] {
  const matches = useMatches()
  for (let i = matches.length - 1; i >= 0; i--) {
    const handle = matches[i].handle as RouteHandle | undefined
    if (handle?.crumb) {
      return handle.crumb
    }
  }
  return []
}

export function AppHeader({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { user, signOut } = useAuth()
  const crumbs = useBreadcrumb()

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-card px-4 sm:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMenu}
        aria-label="Open navigation"
      >
        <Menu />
      </Button>

      <nav aria-label="Breadcrumb" className="min-w-0">
        <ol className="flex items-center gap-2 text-sm text-muted-foreground">
          {crumbs.map((crumb, index) => {
            const isCurrent = index === crumbs.length - 1
            // Small screens show only the current page; the sections return from sm up.
            return (
              <li
                key={`${crumb}-${index}`}
                className={cn('min-w-0 items-center gap-2', isCurrent ? 'flex' : 'hidden sm:flex')}
                aria-current={isCurrent ? 'page' : undefined}
              >
                {index > 0 ? <ChevronRight className="hidden size-3.5 shrink-0 sm:block" aria-hidden="true" /> : null}
                <span className={cn('truncate', isCurrent && 'font-medium text-foreground')}>{crumb}</span>
              </li>
            )
          })}
        </ol>
      </nav>

      {user ? (
        <div className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2 rounded-md p-1 pr-2 text-sm hover:bg-secondary focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none"
                aria-label={`Account menu for ${user.first_name} ${user.last_name}`}
              >
                <UserAvatar user={user} />
                <span className="hidden font-medium sm:inline">
                  {user.first_name} {user.last_name}
                </span>
                <span className="hidden rounded-full border px-2 py-px text-[11px] text-muted-foreground md:inline">
                  {ROLE_LABELS[user.role]}
                </span>
                <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="truncate">
                  {user.first_name} {user.last_name}
                </div>
                <div className="truncate text-xs font-normal text-muted-foreground">{user.email}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/settings">
                  <Settings />
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => signOut()}>
                <LogOut />
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ) : null}
    </header>
  )
}
