import React, { useEffect } from 'react'
import { Route, Routes } from 'react-router-dom'
import Home from './assets/pages/Home.jsx'
import Auth from './assets/pages/Auth.jsx'
import InterviewPage from './assets/pages/InterviewPage.jsx'
import HistoryPage from './assets/pages/HistoryPage.jsx'
import ReportPage from './assets/pages/ReportPage.jsx'
import TimerPage from './assets/components/TimerPage.jsx'
import Pricing from './assets/pages/Pricing.jsx'
import AssessmentsPage from './assets/pages/AssessmentsPage.jsx'
import JoinClassPage from './assets/pages/JoinClassPage.jsx'
import { useDispatch } from 'react-redux'
import { setUserData } from './redux/user.Slice.js'
import axios from 'axios'

// Admin Dashboard Components
import { AdminProvider } from './admin/AdminContext.jsx'
import AdminProtectedRoute from './admin/AdminProtectedRoute.jsx'
import AdminLogin from './admin/AdminLogin.jsx'
import AdminLayout from './admin/AdminLayout.jsx'
import AdminOverview from './admin/AdminOverview.jsx'
import AdminCustomers from './admin/AdminCustomers.jsx'
import AdminCustomerDetail from './admin/AdminCustomerDetail.jsx'
import AdminActivities from './admin/AdminActivities.jsx'
import AdminAnalytics from './admin/AdminAnalytics.jsx'
import AdminAuditLogs from './admin/AdminAuditLogs.jsx'
import AdminMcqManager from './admin/AdminMcqManager.jsx'
import AdminClasses from './admin/AdminClasses.jsx'
import { useAdmin } from './admin/AdminContext.jsx'
import { Navigate } from 'react-router-dom'

const AdminRoleHome = () => {
  const { admin } = useAdmin()
  if (admin?.role === 'teacher') return <Navigate to='/admin/classes' replace />
  return <AdminOverview />
}

const SuperAdminOnly = ({ children }) => {
  const { admin } = useAdmin()
  if (admin?.role !== 'admin') return <Navigate to='/admin/classes' replace />
  return children
}

const isLocalhost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

export const serverUrl =
  import.meta.env.VITE_SERVER_URL ||
  (isLocalhost ? 'http://localhost:8000' : 'https://ai-interview-mern-stack-2.onrender.com')

// Automatically attach credentials and Authorization header to every request
axios.interceptors.request.use((config) => {
  config.withCredentials = true
  const token = localStorage.getItem('token')
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

function App() {
  const dispatch = useDispatch()

  useEffect(() => {
    const getUser = async () => {
      try {
        const result = await axios.get(`${serverUrl}/api/user/current-user`)
        dispatch(setUserData(result.data))
      } catch (error) {
        dispatch(setUserData(null))
      }
    }
    getUser()
  }, [dispatch])

  return (
    <AdminProvider>
      <Routes>
        {/* Public / Customer Routes */}
        <Route path='/' element={<Auth />} />
        <Route path='/home' element={<Home />} />
        <Route path='/interview' element={<InterviewPage />} />
        <Route path='/history' element={<HistoryPage />} />
        <Route path='/report' element={<ReportPage />} />
        <Route path='/report/:id' element={<ReportPage />} />
        <Route path='/timer' element={<TimerPage />} />
        <Route path='/pricing' element={<Pricing />} />
        <Route path='/assessments' element={<AssessmentsPage />} />
        <Route path='/join-class' element={<JoinClassPage />} />
        <Route path='/join-class/:code' element={<JoinClassPage />} />

        {/* Dedicated Admin Login */}
        <Route path='/admin/login' element={<AdminLogin />} />

        {/* Protected Admin & Teacher Routes */}
        <Route path='/admin' element={<AdminProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route index element={<AdminRoleHome />} />
            <Route path='overview' element={<SuperAdminOnly><AdminOverview /></SuperAdminOnly>} />
            <Route path='classes' element={<AdminClasses />} />
            <Route path='mcq' element={<AdminMcqManager />} />
            <Route path='customers' element={<SuperAdminOnly><AdminCustomers /></SuperAdminOnly>} />
            <Route path='customers/:id' element={<SuperAdminOnly><AdminCustomerDetail /></SuperAdminOnly>} />
            <Route path='activities' element={<SuperAdminOnly><AdminActivities /></SuperAdminOnly>} />
            <Route path='analytics' element={<SuperAdminOnly><AdminAnalytics /></SuperAdminOnly>} />
            <Route path='audit-logs' element={<SuperAdminOnly><AdminAuditLogs /></SuperAdminOnly>} />
          </Route>
        </Route>
      </Routes>
    </AdminProvider>
  )
}

export default App
