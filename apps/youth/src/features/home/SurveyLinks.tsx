import type { ProfilePrefsResponse } from '@youp/core/contracts/survey';
import { Card } from '@youp/ui';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';

/** 아직 하지 않은 선택 설문 (생활 설문 · 이번 달 상태 체크). 모두 했으면 그리지 않는다 */
export function SurveyLinks({ surveys }: { surveys: ProfilePrefsResponse['surveys'] }) {
  const links = [
    !surveys.life && { href: '/survey/life', title: '생활 설문 10문항', hint: '거리·예산을 알려 주면 추천이 더 맞아요' },
    !surveys.statusCheckThisMonth && { href: '/survey/status', title: '이번 달 상태 체크', hint: '세 가지만 고르면 돼요' },
  ].filter((l): l is { href: string; title: string; hint: string } => Boolean(l));
  if (links.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-col gap-2" aria-label="선택 설문">
      {links.map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="block rounded-card">
            <Card className="flex min-h-11 items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block text-card-title font-extrabold text-ink">{l.title}</span>
                <span className="block text-caption font-medium text-sub">{l.hint}</span>
              </span>
              <ChevronRight size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-muted" />
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
