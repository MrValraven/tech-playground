import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import PageError from './components/page/PageError'
import AppLayout from './layout/AppLayout'
import ExperimentPage from './layout/ExperimentPage'
import { experiments } from './experiments'

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to={experiments[0]?.slug ?? '/'} replace /> },
      { path: ':slug', element: <ExperimentPage />, errorElement: <PageError /> },
    ],
  },
])

export default function App() {
  return <RouterProvider router={router} />
}
