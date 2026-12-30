import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { useMachineStore } from '@/store/machineStore';
import { Outlet } from 'react-router-dom';
import { usePermissions } from '@/lib/permissions';
import { Sidebar, SidebarProvider } from '@/components/sidebar/Sidebar';
import { useMachineHub } from '@/lib/signalr/machineHub';

/** Only after a few seconds, so opening a page or a short hiccup shows nothing. */
function ConnectionNotice() {
  const live = useMachineStore((s) => !!s.hubConnection);
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (live) { setLate(false); return; }
    const timer = setTimeout(() => setLate(true), 4000);
    return () => clearTimeout(timer);
  }, [live]);
  if (!late) return null;
  return (
    <p role="status" className="flex items-center gap-2 px-3 py-2 mb-4 text-sm border rounded-lg text-amber-200 bg-amber-950/50 border-amber-700/50">
      <WifiOff size={14} className="shrink-0" /> No live connection to the server. What you see may be old. Trying again…
    </p>
  );
}

export function AppLayout() {
  const isIT = usePermissions().pages.includes('machines');
  useMachineHub(isIT);

  return (
    <SidebarProvider>
      <Sidebar />
      <main className="flex-1 min-w-0 overflow-auto p-6">
        {isIT && <ConnectionNotice />}
        <Outlet />
      </main>
    </SidebarProvider>
  );
}
