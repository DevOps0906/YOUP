'use client';

import type { Interest, ProfilePrefsResponse } from '@youp/core/contracts/survey';
import { Button, Chip, cx } from '@youp/ui';
import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { surveyApi } from '@/lib/api-survey';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { INTEREST_OPTIONS, TODAY_MODES } from './homeOptions';

/**
 * 관심 칩 8개 · 오늘의 방식 4개. 누르면 바로 화면을 바꾸고(낙관적 갱신) PATCH /api/profile로 저장한다.
 * 실패하면 마지막으로 저장된 값으로 되돌린다.
 */
export function HomePrefs({ initial }: { initial: ProfilePrefsResponse }) {
  const router = useRouter();
  const [interests, setInterests] = useState<Interest[]>(initial.interests);
  const [mode, setMode] = useState(initial.todayMode);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef({ interests: initial.interests, todayMode: initial.todayMode });
  const seq = useRef(0);
  const pending = useRef<Promise<unknown>>(Promise.resolve());

  function save(body: { interests?: Interest[]; todayMode?: number }) {
    const id = ++seq.current;
    setError(null);
    const p = surveyApi.updateProfile(body).then(
      (res) => {
        saved.current = { interests: res.interests, todayMode: res.todayMode };
      },
      (err: unknown) => {
        handleAuthError(err);
        if (id !== seq.current) return;
        setInterests(saved.current.interests);
        setMode(saved.current.todayMode);
        setError(`저장하지 못했어요. ${errorText(err)}`);
      },
    );
    pending.current = pending.current.then(() => p);
  }

  function toggleInterest(value: Interest) {
    const next = interests.includes(value) ? interests.filter((i) => i !== value) : [...interests, value];
    setInterests(next);
    save({ interests: next });
  }

  function pickMode(value: number) {
    if (value === mode) return;
    setMode(value);
    save({ todayMode: value });
  }

  async function goToday() {
    await pending.current;
    router.push('/today');
  }

  return (
    <>
      <section aria-labelledby="interest-title" className="mt-6">
        <div className="flex items-baseline justify-between">
          <h2 id="interest-title" className="text-card-title font-extrabold text-ink">
            관심 있는 것
          </h2>
          <p className="text-caption font-medium text-sub" aria-live="polite">
            {interests.length === 0 ? '골라도, 안 골라도 괜찮아요' : `${interests.length}개 골랐어요`}
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((o) => (
            <Chip key={o.value} on={interests.includes(o.value)} onClick={() => toggleInterest(o.value)}>
              {o.label}
            </Chip>
          ))}
        </div>
      </section>

      <section aria-labelledby="mode-title" className="mt-6">
        <h2 id="mode-title" className="text-card-title font-extrabold text-ink">
          오늘의 방식
        </h2>
        <div role="radiogroup" aria-labelledby="mode-title" className="mt-3 grid grid-cols-2 gap-2">
          {TODAY_MODES.map((m) => {
            const on = m.value === mode;
            return (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => pickMode(m.value)}
                className={cx(
                  'flex min-h-16 flex-col items-start justify-center rounded-button-app px-3.5 py-3 text-left',
                  on ? 'border-2 border-primary bg-primary-soft' : 'border border-line bg-surface',
                )}
              >
                <span className="flex items-center gap-1 text-card-title font-extrabold text-ink">
                  {on ? <Check size={16} strokeWidth={1.8} aria-hidden="true" className="text-primary" /> : null}
                  {m.title}
                </span>
                <span className="mt-0.5 text-caption font-medium text-sub">{m.hint}</span>
              </button>
            );
          })}
        </div>
      </section>

      {error ? (
        <p role="alert" className="mt-3 rounded-notice bg-warn-soft px-4 py-3 text-label font-bold text-warn">
          {error}
        </p>
      ) : null}

      <Button block className="mt-5" onClick={() => void goToday()}>
        첫걸음 추천 받기
      </Button>
    </>
  );
}
