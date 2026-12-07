import { PageHeader } from '@/components/PageHeader';
import { ApprovalsBoard } from '@/features/console-approvals/ApprovalsBoard';

export const metadata = { title: '승인함 · YOUP 기관 콘솔' };

export default function ApprovalsPage() {
  return (
    <>
      <PageHeader title="승인함" description="AI 제안과 적립 보류를 확인하고 결정해요. 승인한 것만 실행돼요." />
      <ApprovalsBoard />
    </>
  );
}
