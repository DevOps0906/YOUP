'use client';

import { LogOut } from 'lucide-react';
import { useLogout } from './useLogout';

export function MobileLogoutButton() {
  const logout = useLogout();
  return (
    <button
      type="button"
      onClick={logout}
      aria-label="로그아웃"
      className="ml-auto inline-flex size-11 items-center justify-center rounded-button-console text-navy-sub"
    >
      <LogOut size={20} aria-hidden="true" />
    </button>
  );
}
