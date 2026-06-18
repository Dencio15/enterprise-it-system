import { Outlet } from 'react-router-dom';
import { TitleBar } from '@/components/titlebar/TitleBar';

export function RootLayout() {
  return (
    <div className="flex flex-col h-full bg-background">
      <TitleBar />
      <div className="flex-1 min-h-0">
        <Outlet />
      </div>
    </div>
  );
}
