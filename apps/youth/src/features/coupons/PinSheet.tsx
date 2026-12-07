'use client';

import { Button } from '@youp/ui';
import { useEffect, useId, useRef, useState } from 'react';

export interface PinSheetProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  onSubmit: (pin: string) => void;
  onClose: () => void;
}

/**
 * 상점 직원 확인 시트 (시안 ‘직원 확인’ 버튼 → PIN 4자리). 청년 혼자 사용 처리하지 못하게 상점 번호를 받는다.
 * 입력값은 화면 상태에만 두고 저장하지 않는다.
 */
export function PinSheet({ open, busy, error, onSubmit, onClose }: PinSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const descId = useId();
  const inputId = useId();
  const [pin, setPin] = useState('');

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setPin('');
      dialog.showModal();
      inputRef.current?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // 틀리면 다시 넣도록 비운다
  useEffect(() => {
    if (error) {
      setPin('');
      inputRef.current?.focus();
    }
  }, [error]);

  const ready = /^\d{4}$/.test(pin);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-app rounded-t-card bg-surface px-5 pt-5 pb-6 text-ink backdrop:bg-ink/40"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !busy) onSubmit(pin);
        }}
      >
        <h2 id={titleId} className="text-section font-extrabold text-ink">
          상점 직원 확인
        </h2>
        <p id={descId} className="mt-1 text-body font-medium text-sub">
          직원이 상점 확인 번호 4자리를 넣어 주세요. 확인되면 쿠폰이 사용 처리되고 다시 쓸 수 없어요.
        </p>
        <label htmlFor={inputId} className="mt-4 block text-label font-bold text-ink">
          상점 확인 번호
        </label>
        <input
          ref={inputRef}
          id={inputId}
          type="password"
          inputMode="numeric"
          autoComplete="off"
          pattern="\d{4}"
          maxLength={4}
          value={pin}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
          className="mt-1 h-12.5 w-full rounded-button-app border border-line bg-surface px-4 text-center text-display font-extrabold tracking-title text-ink"
        />
        {error ? (
          <p role="alert" className="mt-2 text-label font-bold text-danger">
            {error}
          </p>
        ) : null}
        <Button type="submit" variant="navy" block className="mt-5" disabled={!ready || busy}>
          {busy ? '확인하는 중…' : '사용 처리'}
        </Button>
        <Button variant="outline" block className="mt-2" onClick={onClose} disabled={busy}>
          닫기
        </Button>
      </form>
    </dialog>
  );
}
