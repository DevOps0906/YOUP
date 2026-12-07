import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AuthGuard } from '@/features/auth/AuthGuard';
import { MobileLogoutButton } from '@/features/auth/MobileLogoutButton';
import { ApprovalsBoard } from '@/features/console-approvals/ApprovalsBoard';

export const metadata = { title: '모바일 승인함 · YOUP 기관 콘솔' };

export default function MobileApprovalsPage() {
  return (
    <AuthGuard>
      <div className="mx-auto min-h-screen max-w-app bg-bg-console">
        <header className="flex items-center gap-1 bg-navy px-2 py-2 text-surface">
          <Link href="/" aria-label="현황으로" className="inline-flex size-11 items-center justify-center rounded-button-console">
            <ChevronLeft size={22} aria-hidden="true" />
          </Link>
          <h1 className="text-section font-extrabold">승인함</h1>
          <MobileLogoutButton />
        </header>
        <main className="px-5 py-5">
          <ApprovalsBoard compact />
        </main>
      </div>
    </AuthGuard>
  );
}
