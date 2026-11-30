import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { NavLink } from 'react-router'

import { navigationFor } from '@/auth/navigation'
import { ROLE_LABELS } from '@/auth/roles'
import { useAuth } from '@/auth/useAuth'
import { cn } from '@/lib/utils'

import { BrandMark } from './BrandMark'
import { UserAvatar } from './UserAvatar'

interface SidebarProps {
  collapsed?: boolean
  onToggleCollapse?: () => void
  /** Called after a link is followed (closes the small-screen sheet). */
  onNavigate?: () => void
}

export function Sidebar({ collapsed = false, onToggleCollapse, onNavigate }: SidebarProps) {
  const { user, signOut } = useAuth()
  if (!user) {
    return null
  }
  const sections = navigationFor(user.role)

  return (
    <div className="flex h-full w-full flex-col px-3 py-4">
      <div className={cn('flex items-center gap-2 px-2 pb-5', collapsed && 'flex-col px-0')}>
        <BrandMark />
        {collapsed ? null : <span className="text-base font-semibold tracking-tight">WeighIn</span>}
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            className={cn(
              'grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
              !collapsed && 'ml-auto',
            )}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          </button>
        ) : null}
      </div>

      <nav aria-label="Main" className="flex-1 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.label} className="mb-2">
            {collapsed ? (
              <div className="mx-2 my-3 h-px bg-border" />
            ) : (
              <div className="px-3 pt-3 pb-1 text-[11px] font-medium tracking-wider text-faint uppercase">
                {section.label}
              </div>
            )}
            <ul>
              {section.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.path === '/'}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'my-px flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium text-neutral-ink hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
                        collapsed && 'justify-center px-0',
                        isActive && 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground',
                      )
                    }
                  >
                    <item.icon className="size-4 shrink-0" aria-hidden="true" />
                    <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div
        className={cn(
          'mt-3 flex items-center gap-3 border-t px-2 pt-4',
          collapsed && 'flex-col px-0',
        )}
      >
        <UserAvatar user={user} />
        {collapsed ? null : (
          <div className="min-w-0 leading-tight">
            <div className="truncate text-sm font-medium">
              {user.first_name} {user.last_name}
            </div>
            <div className="truncate text-xs text-muted-foreground">{ROLE_LABELS[user.role]}</div>
          </div>
        )}
        <button
          type="button"
          onClick={() => signOut()}
          className={cn(
            'grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/30 focus-visible:outline-none',
            !collapsed && 'ml-auto',
          )}
          aria-label="Log out"
          title="Log out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  )
}
