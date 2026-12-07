'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AudioLines,
  Bot,
  CalendarDays,
  ClipboardList,
  Coins,
  FileText,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  ScrollText,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { cx } from '@youp/ui';
import { api, useApi } from '@/lib/api';
import { ROLE_LABEL, getDisplayRole, type ConsoleRole } from '@/lib/session';
import { useLogout } from '@/features/auth/useLogout';

interface NavItem {
  label: string;
  icon: LucideIcon;
  /** 없으면 이번 범위 밖 → ‘준비 중’ 페이지 */
  href?: string;
  badge?: boolean;
}

const items: NavItem[] = [
  { label: '현황', icon: LayoutDashboard, href: '/' },
  { label: '승인함', icon: Inbox, href: '/approvals', badge: true },
  { label: '행사·미션', icon: CalendarDays, href: '/events' },
  { label: '단계·사다리 설정', icon: Layers, href: '/ladder' },
  { label: '포인트·예산', icon: Coins, href: '/points' },
  { label: '설문 응답 집계', icon: ClipboardList, href: '/surveys' },
  { label: 'AI 에이전트', icon: Bot, href: '/agents' },
  { label: '음성 지원', icon: AudioLines, href: '/voice' },
  { label: '성과 리포트', icon: FileText, href: '/reports' },
  { label: '감사 로그', icon: ScrollText, href: '/audit' },
  { label: '유저 관리', icon: Users, href: '/users' },
];

function normalize(path: string): string {
  return path.length > 1 ? path.replace(/\/$/, '') : path;
}

export function Sidebar() {
  const pathname = normalize(usePathname() ?? '/');
  const overview = useApi('overview', () => api.admin.overview(), { intervalMs: 30_000 });
  const pending = overview.data ? overview.data.pendingProposals + overview.data.pendingHolds : 0;
  const logout = useLogout();
  const [role, setRole] = useState<ConsoleRole | null>(null);
  useEffect(() => setRole(getDisplayRole()), []);

  return (
    <nav aria-label="콘솔 메뉴" className="bg-navy px-3 py-4 text-surface tablet:min-h-screen tablet:w-60 tablet:shrink-0">
      <p className="px-3 pb-4 text-section font-extrabold">YOUP 기관 콘솔</p>
      <ul className="flex flex-wrap gap-1 tablet:flex-col tablet:flex-nowrap">
        {items.map((item) => {
          const Icon = item.icon;
          const href = item.href ?? '/soon';
          const selected = item.href !== undefined && pathname === item.href;
          return (
            <li key={item.label}>
              <Link
                href={href}
                aria-current={selected ? 'page' : undefined}
                className={cx(
                  'flex h-11 items-center gap-2.5 rounded-button-console px-3 text-label font-bold',
                  selected ? 'bg-navy-2 text-surface' : 'text-navy-sub hover:bg-navy-2',
                )}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="whitespace-nowrap">{item.label}</span>
                {item.href === undefined ? <span className="sr-only">(준비 중)</span> : null}
                {item.badge && pending > 0 ? (
                  <span className="ml-auto inline-flex min-w-6 items-center justify-center rounded-pill bg-console-primary px-1.5 text-tag font-bold tabular-nums text-surface">
                    {pending}
                    <span className="sr-only">건 대기</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex items-center justify-between gap-2 border-t border-navy-2 px-3 pt-4">
        <p className="text-label text-navy-sub">
          역할 <span className="font-bold text-surface">{role ? ROLE_LABEL[role] : '알 수 없음'}</span>
        </p>
        <button
          type="button"
          onClick={logout}
          className="inline-flex h-11 items-center gap-1.5 rounded-button-console px-3 text-label font-bold text-navy-sub hover:bg-navy-2"
        >
          <LogOut size={18} strokeWidth={1.8} aria-hidden="true" />
          로그아웃
        </button>
      </div>
    </nav>
  );
}
