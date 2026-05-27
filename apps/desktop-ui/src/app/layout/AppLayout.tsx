import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar, SidebarProvider } from '@/components/sidebar/Sidebar';
import { useMachineHub } from '@/lib/signalr/machineHub';
import { useThemeStore, applyTheme } from '@/store/themeStore';

export function AppLayout() {
  useMachineHub();
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  return (
    <SidebarProvider>
      <Sidebar />
      <main className="flex-1 overflow-auto p-6">
        <Outlet />
      </main>
    </SidebarProvider>
  );
}
