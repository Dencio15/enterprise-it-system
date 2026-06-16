import { Outlet } from 'react-router-dom';
import { Sidebar } from '@/components/sidebar/Sidebar';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { useMachineHub } from '@/lib/signalr/machineHub';

export function AppLayout() {
  useMachineHub();

  return (
    <SidebarProvider>
      <Sidebar />
      <SidebarInset>
        <header className="flex items-center gap-2 border-b border-sidebar-border px-4 py-2">
          <SidebarTrigger />
        </header>
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
