import { useAuth } from '@/auth/useAuth'

import AdminDashboard from './dashboard/AdminDashboard'
import { InspectorDashboard, OfficerDashboard } from './dashboard/RoleDashboards'

/** Every role lands here (decision 19); each sees a dashboard built from what it may read. */
export default function DashboardPage() {
  const { user } = useAuth()
  if (!user) {
    return null
  }
  if (user.role === 'ADMIN') {
    return <AdminDashboard />
  }
  if (user.role === 'RECEIVING_OFFICER') {
    return <OfficerDashboard />
  }
  return <InspectorDashboard />
}
