'use client';

import { Button, KVList, KVRow } from '@youp/ui';
import { useEffect, useId, useRef } from 'react';

export interface VoiceConsentSheetProps {
  open: boolean;
  onAgree: () => void;
  onClose: () => void;
}

/** 음성 소감 첫 1회 안내 + 동의(UI 명세 6-3). 하단 시트. */
export function VoiceConsentSheet({ open, onAgree, onClose }: VoiceConsentSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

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
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-card bg-surface px-5 pt-5 pb-6 text-ink backdrop:bg-ink/40"
    >
      <h2 id={titleId} className="text-section font-extrabold text-ink">
        말로 소감 남기기
      </h2>
      <p className="mt-1 text-body font-medium text-sub">말한 소리를 글로 바꿔 드려요. 글은 고친 뒤 직접 보내요.</p>
      <KVList className="mt-3">
        <KVRow label="쓰는 곳" value="한 줄 소감 받아쓰기" />
        <KVRow label="소리 보관" value="0일 · 글로 바꾼 뒤 바로 지워요" />
        <KVRow label="처리" value="AI 받아쓰기 서비스로 보내 글로 바꿔요" />
        <KVRow label="그만두기" value="내 정보에서 언제든 끌 수 있어요" />
      </KVList>
      <Button block className="mt-5" onClick={onAgree}>
        동의하고 말하기
      </Button>
      <Button variant="outline" block className="mt-2" onClick={onClose}>
        글로 쓸게요
      </Button>
    </dialog>
  );
}
