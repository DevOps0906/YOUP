'use client';

import type { SurveyDetailResponse } from '@youp/core/contracts/survey';
import { Button, Chip, Notice, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import Link from 'next/link';
import { useState } from 'react';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { surveyApi } from '@/lib/api-survey';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';

/** 진단이 아님 — 고정 문구 */
const NOT_DIAGNOSIS = '진단이나 평가가 아니에요. 답은 점수로 바꾸지 않고, 추천과 이름 없는 기관 통계에만 써요.';

/** 월 1회 상태 체크 (시안 18). 3문항을 모두 고르면 보내기. 결과를 점수로 보여 주지 않는다 */
export function StatusCheckScreen() {
  const back = useBack('/');
  const { data, error, loading, reload } = useApi(() => surveyApi.survey('status_check'), []);

  return (
    <main className="px-5 pb-10">
      <TopBar title="이번 달 상태 체크" onBack={back} />
      {loading ? (
        <div className="mt-4">
          <LoadingCards count={3} />
        </div>
      ) : error || !data ? (
        <ApiErrorState error={error} onRetry={reload} />
      ) : (
        <StatusCheck data={data} />
      )}
    </main>
  );
}

function monthLabel(period: string): string {
  const m = Number(period.slice(5, 7));
  return m ? `${m}월` : '이번 달';
}

function StatusCheck({ data }: { data: SurveyDetailResponse }) {
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(data.answers)) if (typeof v === 'string') out[k] = v;
    return out;
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ awarded: number } | null>(null);
  const ready = data.questions.every((q) => answers[q.code]);

  async function send() {
    setSaving(true);
    setError(null);
    try {
      const res = await surveyApi.saveSurvey('status_check', { answers, complete: true });
      setDone({ awarded: res.awarded });
    } catch (err) {
      handleAuthError(err);
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <>
        <h2 className="mt-6 text-title font-extrabold text-ink">고마워요. {monthLabel(data.period)} 이야기를 잘 받았어요.</h2>
        <p className="mt-1 text-body font-medium text-sub">어떤 답이든 괜찮아요. 다음 달 추천에 참고할게요.</p>
        <Notice tone={done.awarded > 0 ? 'mint' : 'neutral'} className="mt-4" role="status">
          {done.awarded > 0 ? (
            <>
              <strong className="whitespace-nowrap">+{formatNumber(done.awarded)}P</strong>가 쌓였어요.
            </>
          ) : (
            '이번 달 포인트는 이미 받았어요. 고친 답은 저장했어요.'
          )}
        </Notice>
        <Link href="/" className={buttonClassName({ block: true, className: 'mt-6' })}>
          처음 화면으로
        </Link>
      </>
    );
  }

  return (
    <>
      <h2 className="mt-4 text-title font-extrabold text-ink">{monthLabel(data.period)}은 어땠나요?</h2>
      <p className="mt-1 text-body font-medium text-sub">
        한 달에 한 번, 세 가지만 골라 주세요.
        {data.completed ? ' 이번 달은 이미 보냈어요. 고쳐도 포인트는 더 쌓이지 않아요.' : ` 보내면 +${formatNumber(data.reward)}P가 쌓여요.`}
      </p>
      <div className="mt-5 flex flex-col gap-6">
        {data.questions.map((q) => (
          <fieldset key={q.code}>
            <legend className="text-card-title font-extrabold text-ink">{q.prompt}</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {q.options.map((o) => (
                <Chip
                  key={o.value}
                  on={answers[q.code] === o.value}
                  disabled={saving}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.code]: o.value }))}
                >
                  {o.label}
                </Chip>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
      <Notice tone="neutral" className="mt-6">
        {NOT_DIAGNOSIS}
      </Notice>
      {error ? (
        <p role="alert" className="mt-4 rounded-notice bg-warn-soft px-4 py-3 text-label font-bold text-warn">
          보내지 못했어요. {error}
        </p>
      ) : null}
      <Button block className="mt-6" disabled={!ready || saving} onClick={() => void send()}>
        {saving ? '보내는 중…' : ready ? '보내기' : '세 가지를 모두 골라 주세요'}
      </Button>
    </>
  );
}
