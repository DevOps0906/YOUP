import type { ReactNode } from 'react';
import { Sidebar } from '@/components/Sidebar';
import { AuthGuard } from '@/features/auth/AuthGuard';

export default function MainLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <div className="min-h-screen bg-bg-console tablet:flex">
        <Sidebar />
        <main className="min-w-0 flex-1 px-5 py-6 tablet:px-8 tablet:py-7">{children}</main>
      </div>
    </AuthGuard>
  );
}
