import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import LoginPage from './pages/LoginPage';
import DashboardLayout from './pages/DashboardLayout';
import CatalogPage from './pages/CatalogPage';
import UsersPage from './pages/UsersPage';
import ComputersPage from './pages/ComputersPage';
import TicketsPage from './pages/TicketsPage';
import StatsPage from './pages/StatsPage';
import ChangePasswordPage from './pages/ChangePasswordPage';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ padding: 24 }}>Đang kiểm tra phiên...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.vai_tro)) return <Navigate to="/tickets" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/tickets" replace />} />
              <Route path="tickets" element={<TicketsPage />} />
              <Route path="may-tinh" element={<ComputersPage />} />
              <Route
                path="danh-muc"
                element={
                  <ProtectedRoute roles={['ADMIN']}>
                    <CatalogPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="tai-khoan"
                element={
                  <ProtectedRoute roles={['ADMIN', 'ENGINEER']}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="thong-ke"
                element={
                  <ProtectedRoute roles={['ADMIN', 'FINANCE', 'ENGINEER']}>
                    <StatsPage />
                  </ProtectedRoute>
                }
              />
              <Route path="doi-mat-khau" element={<ChangePasswordPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}