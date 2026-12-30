import { lazy, Suspense } from 'react';
import { useSession } from '@/features/auth/session';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { AppLayout } from '@/app/layout/AppLayout';
import { LoginPage } from '@/pages/login/LoginPage';
import { usePermissions } from '@/lib/permissions';
import { LoadingState } from '@/components/PageState';

// Each page is its own file, so the first one opens without loading the form editor and the floor plan
const DashboardPage = lazy(() => import('@/pages/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const MachinesPage = lazy(() => import('@/pages/machines/MachinesPage').then((m) => ({ default: m.MachinesPage })));
const EmployeesPage = lazy(() => import('@/pages/employees/EmployeesPage').then((m) => ({ default: m.EmployeesPage })));
const InventoryPage = lazy(() => import('@/pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const TasksPage = lazy(() => import('@/pages/tasks/TasksPage').then((m) => ({ default: m.TasksPage })));
const MachineDetailPage = lazy(() => import('@/pages/machines/MachineDetailPage').then((m) => ({ default: m.MachineDetailPage })));
const UsersPage = lazy(() => import('@/pages/users/UsersPage').then((m) => ({ default: m.UsersPage })));
const EmployeePage = lazy(() => import('@/pages/employees/EmployeePage').then((m) => ({ default: m.EmployeePage })));
const TicketsPage = lazy(() => import('@/pages/tickets/TicketsPage').then((m) => ({ default: m.TicketsPage })));
const PermissionsPage = lazy(() => import('@/pages/permissions/PermissionsPage').then((m) => ({ default: m.PermissionsPage })));
const FormsPage = lazy(() => import('@/pages/forms/FormsPage').then((m) => ({ default: m.FormsPage })));
const AuditPage = lazy(() => import('@/pages/audit/AuditPage').then((m) => ({ default: m.AuditPage })));

function RequireAuth({ children }: { children: JSX.Element }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

/** Sends people away from pages their role does not have. */
function Only({ page, children }: { page: string; children: JSX.Element }) {
  if (!usePermissions().pages.includes(page)) return <Navigate to="/" replace />;
  return <Suspense fallback={<LoadingState what="the page" />}>{children}</Suspense>;
}

function Home() {
  const [first] = usePermissions().pages;
  return <Navigate to={first ? `/${first}` : '/login'} replace />;
}

export function AppRouter() {
  const ready = useSession();
  const signedIn = useAuthStore((s) => s.isAuthenticated);
  if (!ready) return <main role="status" className="p-6">Checking your session…</main>;
  return (
    <Routes>
      <Route path="/login" element={signedIn ? <Home /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Home />} />
        <Route path="dashboard" element={<Only page="dashboard"><DashboardPage /></Only>} />
        <Route path="machines" element={<Only page="machines"><MachinesPage /></Only>} />
        <Route path="machines/:id" element={<Only page="machines"><MachineDetailPage /></Only>} />
        <Route path="employees" element={<Only page="employees"><EmployeesPage /></Only>} />
        <Route path="employees/:id" element={<Only page="employees"><EmployeePage /></Only>} />
        <Route path="tickets" element={<Only page="tickets"><TicketsPage /></Only>} />
        <Route path="permissions" element={<Only page="permissions"><PermissionsPage /></Only>} />
        <Route path="inventory" element={<Only page="inventory"><InventoryPage /></Only>} />
        <Route path="tasks" element={<Only page="tasks"><TasksPage /></Only>} />
        <Route path="users"     element={<Only page="users"><UsersPage /></Only>} />
        <Route path="audit"     element={<Only page="audit"><AuditPage /></Only>} />
        <Route path="forms"    element={<Only page="forms"><FormsPage /></Only>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
