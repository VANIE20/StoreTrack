// ============================================
// STORETRACK - MAIN APP WITH ROUTING
// src/App.tsx
// ============================================
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './hooks/useAuth'
import { useAuthStore } from './store/authStore'
import { ThemeProvider } from './context/ThemeContext'

// Auth pages
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ForgotPassword from './pages/auth/ForgotPassword'

// Protected route + layout
import ProtectedRoute from './components/shared/ProtectedRoute'
import Layout from './components/shared/Layout'

// Pages
import Dashboard from './pages/dashboard/Dashboard'
import POS from './pages/pos/POS'
import ProductList from './pages/products/ProductList'
import TransactionHistory from './pages/transactions/TransactionHistory'
import InventoryList from './pages/inventory/InventoryList'
import LowStockAlerts from './pages/inventory/LowStockAlerts'
import StaffList from './pages/staff/StaffList'
import Settings from './pages/settings/Settings'
import CustomerList from './pages/customers/CustomerList'

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuthStore()
  if (isLoading) return null
  if (isAuthenticated && user) {
    if (user.profile.role === 'cashier') return <Navigate to="/pos" replace />
    return <Navigate to="/dashboard" replace />
  }
  return <>{children}</>
}

function AppRoutes() {
  useAuth()
  return (
    <Routes>
      <Route path="/login"           element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register"        element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />

      <Route path="/pos" element={
        <ProtectedRoute allowedRoles={['admin', 'manager', 'cashier']}>
          <Layout><POS /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/dashboard" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><Dashboard /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/products" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><ProductList /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/transactions" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><TransactionHistory /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/inventory" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><InventoryList /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/inventory/low-stock" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><LowStockAlerts /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/customers" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><CustomerList /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/staff" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <Layout><StaffList /></Layout>
        </ProtectedRoute>
      } />
      <Route path="/settings" element={
        <ProtectedRoute allowedRoles={['admin', 'manager']}>
          <Layout><Settings /></Layout>
        </ProtectedRoute>
      } />

      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ThemeProvider>
  )
}

export default App