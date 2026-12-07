'use client';

import { Button } from '@youp/ui';
import { useEffect, useId, useRef } from 'react';

export interface CancelSheetProps {
  open: boolean;
  busy: boolean;
  /** 불이익 없이 취소할 수 있는 마지막 날 안내(없으면 일반 문구) */
  freeCancelText: string | null;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}

/** 신청 취소 확인 시트(한 번만 묻는다) */
export function CancelSheet({ open, busy, freeCancelText, error, onConfirm, onClose }: CancelSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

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
      <h2 id={titleId} className="text-section font-extrabold text-ink">
        신청을 취소할까요?
      </h2>
      <p id={descId} className="mt-1 text-body font-medium text-sub">
        {freeCancelText ?? '하루 전까지 취소하면 불이익이 없어요.'} 포인트나 기록에는 변화가 없어요.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-label font-medium text-danger">
          {error}
        </p>
      ) : null}
      <Button variant="outline" block className="mt-5" onClick={onConfirm} disabled={busy}>
        {busy ? '취소하는 중…' : '신청 취소하기'}
      </Button>
      <Button block className="mt-2" onClick={onClose} disabled={busy}>
        그대로 둘게요
      </Button>
    </dialog>
  );
}
