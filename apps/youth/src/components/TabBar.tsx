'use client';

import { BookOpen, Compass, House, QrCode, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cx } from '@youp/ui';

interface Tab {
  href: string;
  label: string;
  icon: LucideIcon;
  /** 이 탭이 선택된 것으로 볼 경로 앞부분 */
  match: readonly string[];
}

const TABS: readonly Tab[] = [
  { href: '/', label: '홈', icon: House, match: ['/today'] },
  { href: '/explore', label: '탐색', icon: Compass, match: ['/explore'] },
  { href: '/checkin', label: '인증', icon: QrCode, match: ['/checkin'] },
  { href: '/diary', label: '기록', icon: BookOpen, match: ['/diary'] },
  { href: '/me', label: '내 정보', icon: User, match: ['/me'] },
];

function isActive(pathname: string, tab: Tab): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  if (tab.href === '/' && path === '/') return true;
  return tab.match.some((m) => path === m || path.startsWith(`${m}/`));
}

/** 하단 탭 5개. 높이 68, 선택 시 주요색·700. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav aria-label="주요 메뉴" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface">
      <ul className="mx-auto grid h-17 max-w-app grid-cols-5">
        {TABS.map((tab) => {
          const active = isActive(pathname, tab);
          const Icon = tab.icon;
          return (
            <li key={tab.href} className="flex">
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'flex min-h-11 flex-1 flex-col items-center justify-center gap-1 text-tab',
                  active ? 'font-bold text-primary' : 'font-medium text-muted',
                )}
              >
                <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
