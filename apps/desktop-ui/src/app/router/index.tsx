import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { AppLayout } from '@/app/layout/AppLayout';
import { LoginPage } from '@/pages/login/LoginPage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { MachinesPage } from '@/pages/machines/MachinesPage';
import { EmployeesPage } from '@/pages/employees/EmployeesPage';
import { InventoryPage } from '@/pages/inventory/InventoryPage';
import { TasksPage } from '@/pages/tasks/TasksPage';
import { MachineDetailPage } from '@/pages/machines/MachineDetailPage';
import { UsersPage } from '@/pages/users/UsersPage';
import { FormsPage } from '@/pages/forms/FormsPage';
import { UserSettingsPage } from '@/pages/settings/UserSettingsPage';
import { AuditPage } from '@/pages/audit/AuditPage';
import { usePermissions } from '@/lib/permissions';
import { ProfilePage } from '@/pages/profile/ProfilePage';

function RequireAuth({ children }: { children: JSX.Element }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function RequireAdmin({ children }: { children: JSX.Element }) {
  return usePermissions().isAdmin ? children : <Navigate to="/dashboard" replace />;
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="machines" element={<MachinesPage />} />
        <Route path="machines/:id" element={<MachineDetailPage />} />
        <Route path="employees" element={<EmployeesPage />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="tasks" element={<TasksPage />} />
        <Route path="users"     element={<RequireAdmin><UsersPage /></RequireAdmin>} />
        <Route path="audit"     element={<RequireAdmin><AuditPage /></RequireAdmin>} />
        <Route path="forms"    element={<FormsPage />} />
        <Route path="settings" element={<UserSettingsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
