import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

/** MBTI 성향 테스트 권유 (navy). 끝냈으면 그리지 않는다 — 부르는 쪽이 판단 */
export function MbtiBanner() {
  return (
    <Link href="/survey/mbti" className="mt-6 flex min-h-11 items-center gap-3 rounded-hero bg-navy px-4 py-4">
      <span className="min-w-0 flex-1">
        <span className="block text-label font-bold text-navy-sub">선택 · 12문항</span>
        <span className="mt-0.5 block text-card-title font-extrabold text-surface">성향 테스트로 추천을 더 맞춰 볼까요?</span>
        <span className="mt-0.5 block text-caption font-medium text-navy-sub">처음 한 번은 포인트도 쌓여요</span>
      </span>
      <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-surface" />
    </Link>
  );
}
