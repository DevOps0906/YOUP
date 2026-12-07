import { EmptyState, TopBar, buttonClassName } from '@youp/ui';
import { BookOpen } from 'lucide-react';
import Link from 'next/link';

/** 기록 · 문화 다이어리 — 이번 범위 밖. 자리만 둔다. */
export function DiaryScreen() {
  return (
    <main className="px-5">
      <TopBar title="기록" />
      <EmptyState
        icon={<BookOpen size={40} strokeWidth={1.8} />}
        title="곧 열려요"
        description="참여한 활동을 모아 보는 문화 다이어리를 준비하고 있어요."
        action={
          <Link href="/today" className={buttonClassName({})}>
            오늘의 할 일 보기
          </Link>
        }
      />
    </main>
  );
}
