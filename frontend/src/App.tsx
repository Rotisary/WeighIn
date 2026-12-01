import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router'

import { AuthProvider } from '@/auth/AuthProvider'
import { RequireAuth } from '@/auth/RequireAuth'
import { RequireRole } from '@/auth/RequireRole'
import type { RouteHandle } from '@/components/AppHeader'
import { AppLayout } from '@/components/AppLayout'
import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/queryClient'
import CropDetailPage from '@/pages/crops/CropDetailPage'
import { EditCropPage, NewCropPage } from '@/pages/crops/CropFormPage'
import CropListPage from '@/pages/crops/CropListPage'
import DashboardPage from '@/pages/DashboardPage'
import DeliveryDetailPage from '@/pages/deliveries/DeliveryDetailPage'
import DeliveryListPage from '@/pages/deliveries/DeliveryListPage'
import NewDeliveryPage from '@/pages/deliveries/NewDeliveryPage'
import FarmerDetailPage from '@/pages/farmers/FarmerDetailPage'
import { EditFarmerPage, NewFarmerPage } from '@/pages/farmers/FarmerFormPage'
import FarmerListPage from '@/pages/farmers/FarmerListPage'
import InventoryPage from '@/pages/inventory/InventoryPage'
import LoginPage from '@/pages/LoginPage'
import NotFoundPage from '@/pages/NotFoundPage'
import NewPaymentPage from '@/pages/payments/NewPaymentPage'
import PaymentDetailPage from '@/pages/payments/PaymentDetailPage'
import PaymentListPage from '@/pages/payments/PaymentListPage'
import ReportsPage from '@/pages/reports/ReportsPage'
import SettingsPage from '@/pages/SettingsPage'
import { EditUserPage, NewUserPage } from '@/pages/users/UserFormPage'
import UserListPage from '@/pages/users/UserListPage'
import WarehouseDetailPage from '@/pages/warehouses/WarehouseDetailPage'
import { EditWarehousePage, NewWarehousePage } from '@/pages/warehouses/WarehouseFormPage'
import WarehouseListPage from '@/pages/warehouses/WarehouseListPage'
import AssessmentPage from '@/pages/workflow/AssessmentPage'
import IntakePage from '@/pages/workflow/IntakePage'
import { InspectionQueuePage, WeighingQueuePage } from '@/pages/workflow/QueuePages'
import WeighingPage from '@/pages/workflow/WeighingPage'

const queryClient = createQueryClient()

function crumb(...labels: string[]): RouteHandle {
  return { crumb: labels }
}

const router = createBrowserRouter([
  {
    element: (
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    ),
    children: [
      { path: '/login', element: <LoginPage /> },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppLayout />,
            children: [
              { path: '/', element: <DashboardPage />, handle: crumb('Overview', 'Dashboard') },
              { path: '/deliveries', element: <DeliveryListPage />, handle: crumb('Procurement', 'Deliveries') },
              {
                path: '/deliveries/:reference',
                element: <DeliveryDetailPage />,
                handle: crumb('Procurement', 'Deliveries', 'Delivery'),
              },
              {
                element: <RequireRole roles={['RECEIVING_OFFICER']} />,
                children: [
                  { path: '/deliveries/new', element: <NewDeliveryPage />, handle: crumb('Procurement', 'Deliveries', 'Register') },
                  {
                    path: '/deliveries/:reference/weighing',
                    element: <WeighingPage />,
                    handle: crumb('Quality Control', 'Weighing', 'Record weighing'),
                  },
                ],
              },
              {
                element: <RequireRole roles={['ADMIN', 'RECEIVING_OFFICER']} />,
                children: [
                  { path: '/weighing', element: <WeighingQueuePage />, handle: crumb('Quality Control', 'Weighing') },
                  {
                    path: '/deliveries/:reference/intake',
                    element: <IntakePage />,
                    handle: crumb('Procurement', 'Deliveries', 'Warehouse intake'),
                  },
                ],
              },
              {
                element: <RequireRole roles={['ADMIN', 'QUALITY_INSPECTOR']} />,
                children: [
                  {
                    path: '/quality-assessments',
                    element: <InspectionQueuePage />,
                    handle: crumb('Quality Control', 'Quality Assessments'),
                  },
                ],
              },
              {
                element: <RequireRole roles={['QUALITY_INSPECTOR']} />,
                children: [
                  {
                    path: '/deliveries/:reference/assess',
                    element: <AssessmentPage />,
                    handle: crumb('Quality Control', 'Quality Assessments', 'Assess'),
                  },
                ],
              },
              {
                element: <RequireRole roles={['ADMIN', 'RECEIVING_OFFICER']} />,
                children: [
                  { path: '/farmers', element: <FarmerListPage />, handle: crumb('Procurement', 'Farmers') },
                  { path: '/farmers/:id', element: <FarmerDetailPage />, handle: crumb('Procurement', 'Farmers', 'Farmer') },
                  { path: '/crops', element: <CropListPage />, handle: crumb('Procurement', 'Crop Types') },
                  { path: '/crops/:id', element: <CropDetailPage />, handle: crumb('Procurement', 'Crop Types', 'Crop') },
                ],
              },
              {
                element: <RequireRole roles={['ADMIN']} />,
                children: [
                  { path: '/farmers/new', element: <NewFarmerPage />, handle: crumb('Procurement', 'Farmers', 'Register') },
                  { path: '/farmers/:id/edit', element: <EditFarmerPage />, handle: crumb('Procurement', 'Farmers', 'Edit') },
                  { path: '/crops/new', element: <NewCropPage />, handle: crumb('Procurement', 'Crop Types', 'Add') },
                  { path: '/crops/:id/edit', element: <EditCropPage />, handle: crumb('Procurement', 'Crop Types', 'Edit') },
                  { path: '/warehouses', element: <WarehouseListPage />, handle: crumb('Warehouse', 'Warehouses') },
                  { path: '/warehouses/new', element: <NewWarehousePage />, handle: crumb('Warehouse', 'Warehouses', 'Add') },
                  {
                    path: '/warehouses/:id',
                    element: <WarehouseDetailPage />,
                    handle: crumb('Warehouse', 'Warehouses', 'Warehouse'),
                  },
                  {
                    path: '/warehouses/:id/edit',
                    element: <EditWarehousePage />,
                    handle: crumb('Warehouse', 'Warehouses', 'Edit'),
                  },
                  { path: '/inventory', element: <InventoryPage />, handle: crumb('Warehouse', 'Inventory') },
                  { path: '/payments', element: <PaymentListPage />, handle: crumb('Finance', 'Farmer Payments') },
                  { path: '/reports', element: <Navigate to="/reports/deliveries" replace /> },
                  { path: '/reports/:report', element: <ReportsPage />, handle: crumb('Overview', 'Reports') },
                  { path: '/users', element: <UserListPage />, handle: crumb('System', 'User Management') },
                  { path: '/users/new', element: <NewUserPage />, handle: crumb('System', 'User Management', 'Add') },
                  { path: '/users/:id/edit', element: <EditUserPage />, handle: crumb('System', 'User Management', 'Edit') },
                  { path: '/payments/new', element: <NewPaymentPage />, handle: crumb('Finance', 'Farmer Payments', 'Create') },
                  {
                    path: '/payments/:reference',
                    element: <PaymentDetailPage />,
                    handle: crumb('Finance', 'Farmer Payments', 'Payment'),
                  },
                ],
              },
              { path: '/settings', element: <SettingsPage />, handle: crumb('System', 'Settings') },
              { path: '*', element: <NotFoundPage />, handle: crumb('Page not found') },
            ],
          },
        ],
      },
    ],
  },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </QueryClientProvider>
  )
}
