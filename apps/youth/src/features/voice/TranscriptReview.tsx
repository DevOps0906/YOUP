'use client';

import { VOICE_LIMITS } from '@youp/core/contracts/voice';
import { Button, Card, Tag } from '@youp/ui';
import { useId, useState } from 'react';

export interface TranscriptReviewProps {
  text: string;
  /** mock 받아쓰기면 '테스트 받아쓰기' 표시 */
  mock: boolean;
  masked: boolean;
  onRetry: () => void;
  onUse: (text: string) => void;
}

/** 받아쓴 글 확인·수정(UI 명세 6-3). 여기서는 입력란에 채우기만 하고 보내지 않는다. */
export function TranscriptReview({ text, mock, masked, onRetry, onUse }: TranscriptReviewProps) {
  const [draft, setDraft] = useState(text);
  const fieldId = useId();
  const max = VOICE_LIMITS.maxChars;

  return (
    <Card className="mt-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={fieldId} className="text-label font-bold text-ink">
          받아쓴 글이에요. 고쳐도 돼요
        </label>
        {mock ? <Tag tone="warn">테스트 받아쓰기</Tag> : null}
      </div>
      <textarea
        id={fieldId}
        value={draft}
        onChange={(e) => setDraft(e.target.value.slice(0, max))}
        maxLength={max}
        rows={3}
        className="mt-2 w-full rounded-button-app border border-line bg-surface px-4 py-3 text-body text-ink"
      />
      <div className="mt-1 flex justify-between gap-3 text-caption font-medium text-sub">
        <span>{masked ? '전화번호·이메일 같은 개인정보는 [가림]으로 바꿨어요.' : ''}</span>
        <span className="whitespace-nowrap tabular-nums">
          {draft.length}/{max}
        </span>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="outline" className="flex-1" onClick={onRetry}>
          다시 말하기
        </Button>
        <Button className="flex-1" disabled={!draft.trim()} onClick={() => onUse(draft.trim())}>
          이 글로 쓰기
        </Button>
      </div>
    </Card>
  );
}
