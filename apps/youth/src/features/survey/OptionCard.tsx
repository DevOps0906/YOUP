'use client';

import { cx } from '@youp/ui';
import { Check } from 'lucide-react';

/** 보기 카드 (높이 64 이상 · 제목 15 + 설명 12.5). 선택 = 민트 바탕 + 2px 주요색 */
export function OptionCard({
  kind,
  checked,
  label,
  hint,
  onSelect,
  disabled,
}: {
  kind: 'radio' | 'checkbox';
  checked: boolean;
  label: string;
  hint?: string;
  onSelect: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={checked}
      disabled={disabled}
      onClick={onSelect}
      className={cx(
        'flex min-h-16 w-full items-center gap-3 rounded-button-app px-4 py-3 text-left',
        checked ? 'border-2 border-primary bg-primary-soft' : 'border border-line bg-surface',
        disabled && 'opacity-50',
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          'flex size-5 shrink-0 items-center justify-center border-[1.5px]',
          kind === 'radio' ? 'rounded-full' : 'rounded-tag',
          checked ? 'border-primary bg-primary text-surface' : 'border-line bg-surface',
        )}
      >
        {checked ? <Check size={14} strokeWidth={1.8} /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-card-title font-extrabold text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-caption font-medium text-sub">{hint}</span> : null}
      </span>
    </button>
  );
}

/** 시안의 [대괄호] 자리표시는 실제 값이 없으면 ‘내 동네’로 읽는다 */
export function fillHint(hint: string | undefined): string | undefined {
  return hint?.replace(/\[[^\]]+\]/g, '내 동네');
}
