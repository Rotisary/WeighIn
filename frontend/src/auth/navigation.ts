import {
  Boxes,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  Receipt,
  Scale,
  Settings,
  Sprout,
  Truck,
  UserCog,
  Users,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'

import type { Role } from './roles'

export interface NavItem {
  label: string
  path: string
  icon: LucideIcon
  roles: readonly Role[]
}

export interface NavSection {
  label: string
  items: NavItem[]
}

export const ALL_ROLES: readonly Role[] = ['ADMIN', 'RECEIVING_OFFICER', 'QUALITY_INSPECTOR']
export const PROCUREMENT_ROLES: readonly Role[] = ['ADMIN', 'RECEIVING_OFFICER']

/**
 * The sidebar, in the frontend specification's section order (Overview,
 * Procurement, Quality Control, Warehouse, Finance, System). Each feature adds
 * its own items with the roles from project-plan decision 21; nothing links to
 * a page that does not exist yet.
 */
export const NAVIGATION: NavSection[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ALL_ROLES },
      { label: 'Reports', path: '/reports', icon: FileText, roles: ['ADMIN'] },
    ],
  },
  {
    label: 'Procurement',
    items: [
      { label: 'Farmers', path: '/farmers', icon: Users, roles: PROCUREMENT_ROLES },
      { label: 'Crop Types', path: '/crops', icon: Sprout, roles: PROCUREMENT_ROLES },
      { label: 'Deliveries', path: '/deliveries', icon: Truck, roles: ALL_ROLES },
    ],
  },
  {
    label: 'Quality Control',
    items: [
      { label: 'Weighing', path: '/weighing', icon: Scale, roles: ['ADMIN', 'RECEIVING_OFFICER'] },
      {
        label: 'Quality Assessments',
        path: '/quality-assessments',
        icon: ClipboardCheck,
        roles: ['ADMIN', 'QUALITY_INSPECTOR'],
      },
    ],
  },
  {
    label: 'Warehouse',
    items: [
      { label: 'Warehouses', path: '/warehouses', icon: Warehouse, roles: ['ADMIN'] },
      { label: 'Inventory', path: '/inventory', icon: Boxes, roles: ['ADMIN'] },
    ],
  },
  {
    label: 'Finance',
    items: [{ label: 'Farmer Payments', path: '/payments', icon: Receipt, roles: ['ADMIN'] }],
  },
  {
    label: 'System',
    items: [
      { label: 'User Management', path: '/users', icon: UserCog, roles: ['ADMIN'] },
      { label: 'Settings', path: '/settings', icon: Settings, roles: ALL_ROLES },
    ],
  },
]

/** The sections and items a role may use; sections left empty are dropped. */
export function navigationFor(role: Role, sections: NavSection[] = NAVIGATION): NavSection[] {
  return sections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((section) => section.items.length > 0)
}
