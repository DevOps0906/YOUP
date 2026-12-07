'use client';

import type { SurveyAnswer, SurveyDetailResponse, SurveyQuestion } from '@youp/core/contracts/survey';
import { Button, Card, Notice, ProgressBar, ToggleSwitch, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import Link from 'next/link';
import { useState } from 'react';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { surveyApi } from '@/lib/api-survey';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';
import { OptionCard, fillHint } from './OptionCard';

/** 생활 설문 10문항 (시안 4). 문항마다 저장, 건너뛰면 ‘상관없음’, 마지막 요약에서 완료 */
export function LifeSurveyScreen() {
  const back = useBack('/');
  const { data, error, loading, reload } = useApi(() => surveyApi.survey('life'), []);

  return loading ? (
    <main className="px-5">
      <TopBar title="생활 설문" onBack={back} />
      <div className="mt-4">
        <LoadingCards count={3} />
      </div>
    </main>
  ) : error || !data ? (
    <main className="px-5">
      <TopBar title="생활 설문" onBack={back} />
      <ApiErrorState error={error} onRetry={reload} />
    </main>
  ) : (
    <LifeSurvey data={data} onExit={back} />
  );
}

function initialAnswers(data: SurveyDetailResponse): Record<string, SurveyAnswer | undefined> {
  const out: Record<string, SurveyAnswer | undefined> = {};
  for (const q of data.questions) out[q.code] = data.answers[q.code] ?? (data.completed ? null : undefined);
  return out;
}

function answerText(q: SurveyQuestion, a: SurveyAnswer | undefined): string {
  if (a === null || a === undefined || (Array.isArray(a) && a.length === 0)) return '건너뜀';
  const values = Array.isArray(a) ? a : [a];
  return values.map((v) => q.options.find((o) => o.value === v)?.label ?? v).join(', ');
}

function LifeSurvey({ data, onExit }: { data: SurveyDetailResponse; onExit: () => void }) {
  const total = data.questions.length;
  const [answers, setAnswers] = useState(() => initialAnswers(data));
  const [toggles, setToggles] = useState<string[]>(data.toggles);
  const [index, setIndex] = useState(data.completed ? total : 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ awarded: number } | null>(null);

  async function persist(body: Parameters<typeof surveyApi.saveSurvey>[1]): Promise<boolean> {
    setSaving(true);
    setError(null);
    try {
      const res = await surveyApi.saveSurvey('life', body);
      if (body.complete) setDone({ awarded: res.awarded });
      return true;
    } catch (err) {
      handleAuthError(err);
      setError(errorText(err));
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function next(q: SurveyQuestion, value: SurveyAnswer) {
    const hasToggle = q.options.some((o) => o.toggle);
    const ok = await persist({ answers: { [q.code]: value }, ...(hasToggle ? { toggles } : {}) });
    if (!ok) return;
    setAnswers((prev) => ({ ...prev, [q.code]: value }));
    setIndex((i) => i + 1);
  }

  if (done) {
    return (
      <main className="px-5 pb-10">
        <TopBar title="생활 설문" onBack={onExit} />
        <h2 className="mt-6 text-title font-extrabold text-ink">고마워요, 추천에 바로 반영할게요.</h2>
        <Notice tone={done.awarded > 0 ? 'mint' : 'neutral'} className="mt-4" role="status">
          {done.awarded > 0 ? (
            <>
              <strong className="whitespace-nowrap">+{formatNumber(done.awarded)}P</strong>가 쌓였어요.
            </>
          ) : (
            '포인트는 처음 한 번만 쌓여요. 고친 답은 추천에 반영했어요.'
          )}
        </Notice>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/today" className={buttonClassName({ block: true })}>오늘의 할 일 보기</Link>
          <Link href="/" className={buttonClassName({ block: true, variant: 'outline' })}>처음 화면으로</Link>
        </div>
      </main>
    );
  }

  if (index >= total) {
    return (
      <main className="px-5 pb-10">
        <TopBar title="생활 설문 확인" onBack={() => setIndex(total - 1)} backLabel="이전 문항" />
        <p className="mt-3 text-body font-medium text-sub">
          고른 답을 확인해 주세요. 건너뛴 문항은 ‘상관없음’으로 추천해요.
        </p>
        <ul className="mt-4 flex flex-col gap-2">
          {data.questions.map((q, i) => (
            <li key={q.code}>
              <Card className="flex items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-caption font-medium text-sub">
                    {i + 1}. {q.prompt}
                  </span>
                  <span className={answers[q.code] ? 'block text-card-title font-extrabold text-ink' : 'block text-card-title font-bold text-muted'}>
                    {answerText(q, answers[q.code])}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  className="inline-flex min-h-11 shrink-0 items-center px-2 text-label font-bold text-primary"
                  aria-label={`${i + 1}번 문항 고치기`}
                >
                  고치기
                </button>
              </Card>
            </li>
          ))}
        </ul>
        {error ? <SaveError message={error} /> : null}
        <Button block className="mt-6" disabled={saving} onClick={() => void persist({ answers: {}, complete: true })}>
          {saving ? '저장하는 중…' : data.completed ? '고친 답 저장하기' : `완료하고 +${formatNumber(data.reward)}P 받기`}
        </Button>
      </main>
    );
  }

  const q = data.questions[index];
  if (!q) return null;
  return (
    <QuestionView
      key={q.code}
      q={q}
      index={index}
      total={total}
      initial={answers[q.code] ?? null}
      toggles={toggles}
      onToggles={setToggles}
      saving={saving}
      error={error}
      onPrev={() => (index === 0 ? onExit() : setIndex(index - 1))}
      onNext={(value) => void next(q, value)}
    />
  );
}

function QuestionView({
  q,
  index,
  total,
  initial,
  toggles,
  onToggles,
  saving,
  error,
  onPrev,
  onNext,
}: {
  q: SurveyQuestion;
  index: number;
  total: number;
  initial: SurveyAnswer;
  toggles: string[];
  onToggles: (t: string[]) => void;
  saving: boolean;
  error: string | null;
  onPrev: () => void;
  onNext: (value: SurveyAnswer) => void;
}) {
  const [value, setValue] = useState<SurveyAnswer>(initial);
  const choices = q.options.filter((o) => !o.toggle);
  const toggleOptions = q.options.filter((o) => o.toggle);
  const selected = Array.isArray(value) ? value : value ? [value] : [];

  function pick(v: string) {
    if (!q.multi) {
      setValue(v);
      return;
    }
    // ‘없어요’(none)는 다른 보기와 함께 고르지 않는다
    const next = selected.includes(v) ? selected.filter((s) => s !== v) : v === 'none' ? ['none'] : [...selected.filter((s) => s !== 'none'), v];
    setValue(next.length ? next : null);
  }

  return (
    <main className="px-5 pb-10">
      <TopBar
        title="생활 설문"
        onBack={onPrev}
        backLabel={index === 0 ? '뒤로' : '이전 문항'}
        right={
          <span className="whitespace-nowrap px-2 text-label font-bold tabular-nums text-sub">
            {index + 1} / {total}
          </span>
        }
      />
      <ProgressBar className="mt-2" value={index + 1} max={total} label="생활 설문 진행" valueText={`${total}문항 중 ${index + 1}번째`} />
      <h2 id={`q-${q.code}`} className="mt-6 text-title font-extrabold text-ink">
        {q.prompt}
      </h2>
      <p className="mt-1 text-label font-medium text-sub">{q.multi ? '여러 개 골라도 돼요.' : '하나만 골라 주세요.'} 모르겠으면 건너뛰어도 괜찮아요.</p>
      <div role={q.multi ? 'group' : 'radiogroup'} aria-labelledby={`q-${q.code}`} className="mt-4 flex flex-col gap-2">
        {choices.map((o) => (
          <OptionCard
            key={o.value}
            kind={q.multi ? 'checkbox' : 'radio'}
            checked={selected.includes(o.value)}
            label={o.label}
            hint={fillHint(o.hint)}
            onSelect={() => pick(o.value)}
            disabled={saving}
          />
        ))}
      </div>
      {toggleOptions.map((o) => (
        <Card key={o.value} variant="dashed" className="mt-3 flex min-h-16 items-center gap-3">
          <span id={`t-${o.value}`} className="flex-1 text-card-title font-bold text-ink">
            {o.label}
          </span>
          <ToggleSwitch
            checked={toggles.includes(o.value)}
            aria-labelledby={`t-${o.value}`}
            onChange={(on) => onToggles(on ? [...toggles.filter((t) => t !== o.value), o.value] : toggles.filter((t) => t !== o.value))}
          />
        </Card>
      ))}
      {error ? <SaveError message={error} /> : null}
      <div className="mt-6 flex flex-col gap-2">
        <Button block disabled={saving || value === null} onClick={() => onNext(value)}>
          {saving ? '저장하는 중…' : '다음'}
        </Button>
        <Button block variant="text" disabled={saving} onClick={() => onNext(null)}>
          건너뛰기
        </Button>
      </div>
    </main>
  );
}

function SaveError({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-4 rounded-notice bg-warn-soft px-4 py-3 text-label font-bold text-warn">
      저장하지 못했어요. {message}
    </p>
  );
}
