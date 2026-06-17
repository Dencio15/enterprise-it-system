import { Outlet } from 'react-router-dom';
import { Sidebar, SidebarProvider } from '@/components/sidebar/Sidebar';
import { useMachineHub } from '@/lib/signalr/machineHub';

export function AppLayout() {
  useMachineHub();

  return (
    <SidebarProvider>
      <Sidebar />
      <main className="flex-1 p-6 overflow-auto ">
        <Outlet />
      </main>
    </SidebarProvider>
  );
}
