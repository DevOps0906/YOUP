import type { ReactNode } from 'react';
import { AuthGuard } from '@/components/AuthGuard';
import { TabBar } from '@/components/TabBar';

export default function TabsLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <div className="pb-24">{children}</div>
      <TabBar />
    </AuthGuard>
  );
}
