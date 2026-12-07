'use client';

import {
  MbtiAxis,
  mbtiAxisLetters,
  type MbtiLetter,
  type MbtiResult,
  type SaveMbtiRequest,
  type SurveyDetailResponse,
} from '@youp/core/contracts/survey';
import { Button, Card, Notice, ProgressBar, Segmented, Tag, TopBar, buttonClassName, cx, formatNumber } from '@youp/ui';
import { Check, Info } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ApiErrorState, LoadingCards } from '@/components/StatusViews';
import { surveyApi } from '@/lib/api-survey';
import { errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { useApi } from '@/lib/useApi';
import { useBack } from '@/lib/useBack';
import { MBTI_LETTER_LABELS, MBTI_NOTICE, MBTI_REFLECTION } from './surveyCopy';

type Step = 'intro' | 'question' | 'input' | 'result';

/** 시안 3 · 3-1 · 3-2: 한 경로 안의 단계 (intro → question → result / input) */
export function MbtiScreen() {
  const back = useBack('/');
  const survey = useApi(() => surveyApi.survey('mbti'), []);
  const profile = useApi(() => surveyApi.profile(), []);
  const [step, setStep] = useState<Step>('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, MbtiLetter>>({});
  const [result, setResult] = useState<{ mbti: MbtiResult; awarded: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (survey.loading || profile.loading) {
    return (
      <main className="px-5">
        <TopBar title="성향 테스트" onBack={back} />
        <div className="mt-4">
          <LoadingCards count={2} />
        </div>
      </main>
    );
  }
  if (survey.error || !survey.data) {
    return (
      <main className="px-5">
        <TopBar title="성향 테스트" onBack={back} />
        <ApiErrorState error={survey.error} onRetry={survey.reload} />
      </main>
    );
  }

  const data = survey.data;
  const alreadyRewarded = data.completed || result !== null;
  const existing = result?.mbti ?? profile.data?.mbti ?? null;

  async function submit(body: SaveMbtiRequest) {
    setSaving(true);
    setError(null);
    try {
      const res = await surveyApi.saveMbti(body);
      setResult({ mbti: res, awarded: res.awarded });
      setStep('result');
    } catch (err) {
      handleAuthError(err);
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  function startTest() {
    setAnswers({});
    setIndex(0);
    setError(null);
    setStep('question');
  }

  function choose(code: string, value: MbtiLetter) {
    const next = { ...answers, [code]: value };
    setAnswers(next);
    if (index < data.questions.length - 1) setIndex(index + 1);
    else void submit({ source: 'test', answers: next });
  }

  if (step === 'question') {
    return (
      <QuestionStep
        data={data}
        index={index}
        answers={answers}
        saving={saving}
        error={error}
        onChoose={choose}
        onPrev={() => (index === 0 ? setStep('intro') : setIndex(index - 1))}
      />
    );
  }

  if (step === 'input') {
    return (
      <InputStep
        initial={existing?.type ?? null}
        saving={saving}
        error={error}
        onBack={() => setStep(result ? 'result' : 'intro')}
        onSave={(type) => void submit({ source: 'manual', type })}
      />
    );
  }

  if (step === 'result' && result) {
    return (
      <ResultStep
        mbti={result.mbti}
        awarded={result.awarded}
        alreadyRewarded={data.completed}
        onRetry={startTest}
        onEdit={() => {
          setError(null);
          setStep('input');
        }}
        onBack={back}
      />
    );
  }

  return (
    <main className="px-5 pb-10">
      <TopBar title="성향 테스트" onBack={back} />
      <div className="mt-3 flex gap-1.5">
        <Tag tone="mint">선택</Tag>
        <Tag tone="white">2지선다 {data.questions.length}문항</Tag>
      </div>
      <h2 className="mt-3 text-title font-extrabold text-ink">나에게 맞는 여가를 찾는 성향 테스트</h2>
      <p className="mt-1 text-body font-medium text-sub">답에 맞춰 오늘의 할 일 추천이 조금 달라져요. 하지 않아도 괜찮아요.</p>

      <Notice tone={alreadyRewarded ? 'neutral' : 'mint'} className="mt-4" role="status">
        {alreadyRewarded ? (
          '포인트는 처음 한 번만 쌓여요. 다시 하거나 고쳐도 결과만 바뀌어요.'
        ) : (
          <>
            끝까지 고르면 <strong className="whitespace-nowrap">+{formatNumber(data.reward)}P</strong>가 한 번 쌓여요.
          </>
        )}
      </Notice>

      <Card className="mt-3 flex gap-2.5">
        <Info size={18} strokeWidth={1.8} aria-hidden="true" className="mt-0.5 shrink-0 text-sub" />
        <div className="text-label font-medium text-sub">
          <p className="font-bold text-ink">{MBTI_NOTICE}</p>
          <p className="mt-1">결과는 추천을 고르는 데만 쓰고, 성격을 판정하거나 진단하는 데 쓰지 않아요.</p>
        </div>
      </Card>

      {existing ? (
        <p className="mt-4 text-label font-bold text-sub">
          지금 내 결과: <span className="text-ink">{existing.type}</span> ({existing.source === 'manual' ? '직접 입력' : '테스트'})
        </p>
      ) : null}

      <div className="mt-6 flex flex-col gap-2">
        <Button block onClick={startTest}>
          {existing ? '다시 해 보기' : '시작하기'}
        </Button>
        <Button block variant="outline" onClick={() => setStep('input')}>
          내 MBTI 직접 입력하기
        </Button>
        <Link href="/" className="inline-flex min-h-11 items-center justify-center text-body font-bold text-sub">
          나중에 할게요
        </Link>
      </div>
    </main>
  );
}

function QuestionStep({
  data,
  index,
  answers,
  saving,
  error,
  onChoose,
  onPrev,
}: {
  data: SurveyDetailResponse;
  index: number;
  answers: Record<string, MbtiLetter>;
  saving: boolean;
  error: string | null;
  onChoose: (code: string, value: MbtiLetter) => void;
  onPrev: () => void;
}) {
  const q = data.questions[index];
  const total = data.questions.length;
  if (!q) return null;
  const picked = answers[q.code];
  return (
    <main className="px-5 pb-10">
      <TopBar
        title="성향 테스트"
        onBack={onPrev}
        backLabel="이전 문항"
        right={
          <span className="whitespace-nowrap px-2 text-label font-bold tabular-nums text-sub">
            {index + 1} / {total}
          </span>
        }
      />
      <ProgressBar className="mt-2" value={index + 1} max={total} label="성향 테스트 진행" valueText={`${total}문항 중 ${index + 1}번째`} />
      <h2 className="mt-8 text-question font-extrabold text-ink">{q.prompt}</h2>
      <div className="mt-6 flex flex-col gap-3">
        {q.options.map((o) => {
          const on = picked === o.value;
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              disabled={saving}
              onClick={() => onChoose(q.code, o.value as MbtiLetter)}
              className={cx(
                'flex min-h-19 w-full items-center gap-2 rounded-button-app px-4 text-left text-body-lg font-bold text-ink',
                on ? 'border-2 border-primary bg-primary-soft' : 'border border-line bg-surface',
                saving && 'opacity-50',
              )}
            >
              <span className="flex-1">{o.label}</span>
              {on ? <Check size={20} strokeWidth={1.8} aria-hidden="true" className="shrink-0 text-primary" /> : null}
            </button>
          );
        })}
      </div>
      {saving ? (
        <p role="status" className="mt-4 text-label font-bold text-sub">
          결과를 저장하고 있어요…
        </p>
      ) : null}
      {error ? <ErrorRetry message={error} onRetry={() => picked && onChoose(q.code, picked)} /> : null}
      <p className="mt-6 text-caption text-muted">{MBTI_NOTICE}</p>
    </main>
  );
}

function InputStep({
  initial,
  saving,
  error,
  onBack,
  onSave,
}: {
  initial: string | null;
  saving: boolean;
  error: string | null;
  onBack: () => void;
  onSave: (type: string) => void;
}) {
  const [letters, setLetters] = useState<Partial<Record<MbtiAxis, MbtiLetter>>>(() => {
    if (!initial) return {};
    return Object.fromEntries(MbtiAxis.options.map((axis, i) => [axis, initial[i] as MbtiLetter]));
  });
  const type = MbtiAxis.options.map((a) => letters[a] ?? '').join('');
  const ready = type.length === 4;
  return (
    <main className="px-5 pb-10">
      <TopBar title="내 MBTI 직접 입력" onBack={onBack} />
      <p className="mt-3 text-body font-medium text-sub">알고 있는 유형을 골라 주세요. 축마다 하나씩 골라요.</p>
      <div className="mt-5 flex flex-col gap-4">
        {MbtiAxis.options.map((axis) => {
          const [a, b] = mbtiAxisLetters[axis];
          return (
            <Segmented<string>
              key={axis}
              block
              label={`${MBTI_LETTER_LABELS[a]} 또는 ${MBTI_LETTER_LABELS[b]}`}
              value={letters[axis] ?? ''}
              onChange={(v) => setLetters((prev) => ({ ...prev, [axis]: v as MbtiLetter }))}
              options={[
                { value: a, label: `${a} · ${MBTI_LETTER_LABELS[a]}` },
                { value: b, label: `${b} · ${MBTI_LETTER_LABELS[b]}` },
              ]}
            />
          );
        })}
      </div>
      {error ? <ErrorRetry message={error} /> : null}
      <Button block className="mt-6" disabled={!ready || saving} onClick={() => onSave(type)}>
        {saving ? '저장하는 중…' : ready ? `${type}로 저장하기` : '네 가지를 모두 골라 주세요'}
      </Button>
      <p className="mt-4 text-caption text-muted">{MBTI_NOTICE}</p>
    </main>
  );
}

function ResultStep({
  mbti,
  awarded,
  alreadyRewarded,
  onRetry,
  onEdit,
  onBack,
}: {
  mbti: MbtiResult;
  awarded: number;
  alreadyRewarded: boolean;
  onRetry: () => void;
  onEdit: () => void;
  onBack: () => void;
}) {
  const letters = [...mbti.type] as MbtiLetter[];
  return (
    <main className="px-5 pb-10">
      <TopBar title="성향 테스트 결과" onBack={onBack} />
      <Notice tone={awarded > 0 ? 'mint' : 'neutral'} className="mt-3" role="status">
        {awarded > 0 ? (
          <>
            <strong className="whitespace-nowrap">+{formatNumber(awarded)}P</strong>가 쌓였어요.
          </>
        ) : alreadyRewarded ? (
          '포인트는 처음 한 번만 쌓여요. 결과는 새로 바꿔 두었어요.'
        ) : (
          '결과를 저장했어요.'
        )}
      </Notice>

      <section aria-labelledby="mbti-type" className="mt-3 rounded-hero bg-navy px-5 py-5">
        <p className="text-label font-bold text-navy-sub">{mbti.source === 'manual' ? '직접 입력한 유형' : '나의 여가 성향'}</p>
        <p id="mbti-type" className="mt-1 whitespace-nowrap text-hero-lg font-extrabold text-surface">
          {mbti.type}
        </p>
        <ul className="mt-4 flex flex-col gap-2.5">
          {MbtiAxis.options.map((axis, i) => {
            const [a, b] = mbtiAxisLetters[axis];
            const chosen = letters[i];
            const sa = mbti.axisScores[a];
            const sb = mbti.axisScores[b];
            const counted = sa !== undefined && sb !== undefined && sa + sb > 0;
            return (
              <li key={axis} className="grid grid-cols-[3.5rem_1fr_3.5rem] items-center gap-2 text-label font-bold">
                <span className={chosen === a ? 'text-surface' : 'text-navy-sub'}>
                  {a} {counted ? sa : ''}
                </span>
                <span className="flex h-1.5 overflow-hidden rounded-tag bg-navy-2" aria-hidden="true">
                  {counted ? (
                    <span className="block h-full bg-surface" style={{ width: `${(sa / (sa + sb)) * 100}%` }} />
                  ) : (
                    <span className={cx('block h-full w-1/2 bg-surface', chosen === b && 'ml-auto')} />
                  )}
                </span>
                <span className={cx('text-right', chosen === b ? 'text-surface' : 'text-navy-sub')}>
                  {counted ? sb : ''} {b}
                </span>
                <span className="sr-only">
                  {counted ? `${a} ${sa}개, ${b} ${sb}개 → ${chosen}` : `${chosen}`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="reflect-title" className="mt-5">
        <h2 id="reflect-title" className="text-card-title font-extrabold text-ink">
          추천에 이렇게 반영돼요
        </h2>
        <ul className="mt-2 flex flex-col gap-2">
          {letters.map((l) => (
            <li key={l}>
              <Card className="flex items-start gap-2.5">
                <Tag tone="mint">{l}</Tag>
                <span className="text-label font-medium text-ink">{MBTI_REFLECTION[l]}</span>
              </Card>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-caption text-muted">활동 기록이 쌓이면 실제로 다녀온 활동을 더 많이 반영해요. {MBTI_NOTICE}</p>
      </section>

      <div className="mt-6 flex flex-col gap-2">
        <Link href="/today" className={buttonClassName({ block: true })}>오늘의 할 일 보기</Link>
        <Button block variant="outline" onClick={onRetry}>
          다시 하기
        </Button>
        <Button block variant="text" onClick={onEdit}>
          직접 고치기
        </Button>
      </div>
    </main>
  );
}

function ErrorRetry({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="mt-4 rounded-notice bg-warn-soft px-4 py-3 text-label font-bold text-warn">
      저장하지 못했어요. {message}
      {onRetry ? (
        <button type="button" onClick={onRetry} className="ml-2 inline-flex min-h-11 items-center underline">
          다시 시도
        </button>
      ) : null}
    </div>
  );
}
