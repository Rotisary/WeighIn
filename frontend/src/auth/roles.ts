import type { components } from '@/api/schema'

export type Role = components['schemas']['RoleEnum']

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  RECEIVING_OFFICER: 'Receiving officer',
  QUALITY_INSPECTOR: 'Quality inspector',
}
