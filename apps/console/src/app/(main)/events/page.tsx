import { PageHeader } from '@/components/PageHeader';
import { EventsBoard } from '@/features/events/EventsBoard';

export const metadata = { title: '행사·미션 · YOUP 기관 콘솔' };

export default function EventsPage() {
  return (
    <>
      <PageHeader title="행사·미션" description="원문은 그대로 두고, AI가 만든 현장 미리보기와 부담도를 확인하고 고쳐요." />
      <EventsBoard />
    </>
  );
}
