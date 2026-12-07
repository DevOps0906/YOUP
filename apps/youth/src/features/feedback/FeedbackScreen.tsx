'use client';

import type { FeedbackRequest, FeedbackResponse } from '@youp/core';
import { Button, EmptyState, Hero, Notice, TopBar, buttonClassName, cx, formatNumber } from '@youp/ui';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '@/lib/api';
import { ListenButton } from '@/components/ListenButton';
import { VoiceCommentField } from '@/features/voice/VoiceCommentField';
import { errorText } from '@/lib/errors';
import { joinSentences } from '@/lib/speechText';
import { handleAuthError } from '@/lib/session';

type Choice = FeedbackRequest['choice'];

const CHOICES: ReadonlyArray<{ value: Choice; label: string }> = [
  { value: 'good', label: '좋았어요' },
  { value: 'so_so', label: '그저 그랬어요' },
  { value: 'hard', label: '조금 힘들었어요' },
];

const MAX_COMMENT = 200;

const QUESTION_SPEECH = joinSentences([
  '다녀온 곳은 어땠나요?',
  `${CHOICES.map((c) => c.label).join(', ')} 중에서 하나를 골라 주세요`,
]);

/** 참여 인증 완료 · 어땠나요? 3택 + 한 줄 소감(200자). */
export function FeedbackScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const checkinId = params.get('id');
  const [choice, setChoice] = useState<Choice | null>(null);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FeedbackResponse | null>(null);
  const groupLabelId = useId();
  const commentId = useId();
  const commentHelpId = useId();

  if (!checkinId) {
    return (
      <main className="px-5">
        <TopBar title="어땠나요?" backHref="/" backLabel="홈으로" />
        <EmptyState
          title="인증 기록을 찾지 못했어요"
          description="QR 인증을 마친 뒤에 남길 수 있어요."
          action={
            <Link href="/checkin" className={buttonClassName({})}>
              QR 인증하러 가기
            </Link>
          }
        />
      </main>
    );
  }

  const send = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!choice || sending) return;
    setSending(true);
    setError(null);
    try {
      const text = comment.trim();
      const res = await api.feedback({ checkinId, choice, ...(text ? { comment: text } : {}) });
      setResult(res);
    } catch (err) {
      if (handleAuthError(err)) return;
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  };

  if (result) {
    return (
      <main className="px-5">
        <TopBar title="어땠나요?" />
        <div role="status" className="mt-6">
          <Hero label="답해 줘서 고마워요" value={`+${formatNumber(result.points)}`} unit="P" caption="다음 추천에 오늘 답을 반영할게요." />
        </div>
        <Button block className="mt-5" onClick={() => router.push('/checkin/next')}>
          다음 걸음 보기
        </Button>
        <Button variant="text" block className="mt-2" onClick={() => router.push('/')}>
          홈으로
        </Button>
      </main>
    );
  }

  return (
    <main className="px-5">
      <TopBar title="어땠나요?" backHref="/" backLabel="홈으로" />
      <div className="mt-4 flex flex-col items-center text-center">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Check size={24} strokeWidth={1.8} aria-hidden="true" />
        </span>
        <h2 className="mt-2 text-title font-extrabold text-ink">참여 인증 완료</h2>
        <p className="mt-1 text-body font-medium text-sub">오늘 활동은 어땠나요? 답하면 다음 추천이 바뀌어요.</p>
      </div>

      <form onSubmit={send} className="mt-5">
        <div className="flex items-center justify-between gap-2">
          <p id={groupLabelId} className="text-label font-bold text-ink">
            오늘 활동은
          </p>
          <ListenButton variant="text" label="질문 듣기" text={QUESTION_SPEECH} />
        </div>
        <div role="radiogroup" aria-labelledby={groupLabelId} className="mt-2 flex flex-col gap-2">
          {CHOICES.map((c) => {
            const on = choice === c.value;
            return (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setChoice(c.value)}
                className={cx(
                  'flex min-h-16 items-center justify-between gap-2 rounded-button-app border-2 px-4 py-2 text-left',
                  on ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
                )}
              >
                <span className="text-body font-bold text-ink">{c.label}</span>
                {on ? <Check size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-primary" /> : null}
              </button>
            );
          })}
        </div>

        <div className="mt-5">
          <VoiceCommentField
            label={
              <label htmlFor={commentId} className="block text-label font-bold text-ink">
                한 줄 소감 (선택)
              </label>
            }
            help={
              <div id={commentHelpId} className="mt-1 flex justify-between gap-3 text-caption font-medium text-sub">
                <span>소감은 이름 없이 다음 사람의 미리보기에 쓰일 수 있어요.</span>
                <span className="whitespace-nowrap tabular-nums">
                  {comment.length}/{MAX_COMMENT}
                </span>
              </div>
            }
            onUse={(text) => setComment(text.slice(0, MAX_COMMENT))}
          >
            <textarea
              id={commentId}
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, MAX_COMMENT))}
              maxLength={MAX_COMMENT}
              rows={3}
              aria-describedby={commentHelpId}
              className="mt-1 w-full rounded-button-app border border-line bg-surface px-4 py-3 text-body text-ink"
            />
          </VoiceCommentField>
        </div>

        {error ? (
          <Notice role="alert" className="mt-4">
            {error}
          </Notice>
        ) : null}

        <Button type="submit" block className="mt-5" disabled={!choice || sending}>
          {sending ? '남기는 중…' : '남기기'}
        </Button>
        <Button variant="text" block className="mt-2" onClick={() => router.push('/')}>
          지금은 남기지 않을게요
        </Button>
      </form>
    </main>
  );
}
