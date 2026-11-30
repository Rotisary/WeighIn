import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, RouterProvider } from 'react-router'

import { Toaster } from '@/components/ui/sonner'
import { createQueryClient } from '@/lib/queryClient'
import NotFoundPage from '@/pages/NotFoundPage'
import StartPage from '@/pages/StartPage'

const queryClient = createQueryClient()

const router = createBrowserRouter([
  { path: '/', element: <StartPage /> },
  { path: '*', element: <NotFoundPage /> },
])

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster position="bottom-right" />
    </QueryClientProvider>
  )
}
