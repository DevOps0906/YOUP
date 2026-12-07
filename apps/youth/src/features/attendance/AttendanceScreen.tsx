'use client';

import { errorMessages } from '@youp/core';
import type { AttendanceV2Response } from '@youp/core/contracts/checkin-code';
import { Button, Calendar, Hero, Notice, Skeleton, TopBar, buttonClassName, formatNumber } from '@youp/ui';
import type { CalendarMark } from '@youp/ui';
import { Check, Clock } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { checkinApi } from '@/lib/api-checkin';
import { errorCode, errorText } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { todaySeoul } from '@/lib/format';
import { useApi } from '@/lib/useApi';

type StampState =
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done'; result: AttendanceV2Response }
  | { kind: 'already' }
  | { kind: 'no_checkin' }
  | { kind: 'error'; message: string };

/** 출석 도장. 도장 전·후 두 상태가 한 화면. 포인트는 서버 응답 값만 보여 준다(보류·하루 상한이면 0 + 안내). */
export function AttendanceScreen() {
  const params = useSearchParams();
  const checkinId = params.get('checkin');
  const title = params.get('title');
  const held = params.get('held') === '1';
  const pointsRaw = params.get('points');
  const checkinPoints = pointsRaw !== null && /^-?\d+$/.test(pointsRaw) ? Number(pointsRaw) : null;

  const today = todaySeoul();
  const month = today.slice(0, 7);
  const calendar = useApi(() => api.attendanceMonth(month), [month]);
  const [stamp, setStamp] = useState<StampState>({ kind: 'idle' });

  const press = async () => {
    setStamp({ kind: 'sending' });
    try {
      const result = await checkinApi.attendance();
      setStamp({ kind: 'done', result });
      calendar.reload();
    } catch (err) {
      if (handleAuthError(err)) return;
      const code = errorCode(err);
      if (code === 'ALREADY_ATTENDED') setStamp({ kind: 'already' });
      else if (code === 'NO_CHECKIN_TODAY') setStamp({ kind: 'no_checkin' });
      else setStamp({ kind: 'error', message: errorText(err) });
    }
  };

  const marks: CalendarMark[] = (calendar.data?.days ?? []).map((d) => ({ date: d.date, kind: 'attended' }));

  return (
    <main className="px-5">
      <TopBar title="출석 도장" backHref="/" backLabel="홈으로" />

      {checkinId ? (
        <Notice tone="mint" title="참여 인증 완료" icon={<Check size={18} strokeWidth={1.8} aria-hidden="true" />} className="mt-3">
          {title ? <p>{title}</p> : null}
          {held ? (
            <p>포인트는 적립 확인 중이에요. 확인이 끝나면 쌓여요.</p>
          ) : checkinPoints === 0 ? (
            <p>{errorMessages.DAILY_CAP_REACHED} 참여 인증은 그대로 남아요.</p>
          ) : checkinPoints !== null ? (
            <p>
              참여 포인트 <span className="whitespace-nowrap font-bold">+{formatNumber(checkinPoints)}P</span>가 쌓였어요.
            </p>
          ) : null}
        </Notice>
      ) : null}

      <section aria-labelledby="calendar-title" className="mt-5">
        <h2 id="calendar-title" className="text-section font-extrabold text-ink">
          이번 달 출석
        </h2>
        <div className="mt-2">
          {calendar.loading && !calendar.data ? (
            <div aria-busy="true">
              <Skeleton shape="card" className="h-72" />
            </div>
          ) : calendar.error && !calendar.data ? (
            <ApiErrorState error={calendar.error} onRetry={calendar.reload} />
          ) : (
            <Calendar month={month} marks={marks} today={today} />
          )}
        </div>
      </section>

      <div className="mt-5" aria-live="polite">
        {stamp.kind === 'done' && stamp.result.pendingPoints > 0 ? (
          <Notice tone="mint" title="오늘 출석 완료" icon={<Check size={18} strokeWidth={1.8} aria-hidden="true" />}>
            <p>
              출석 포인트 <span className="whitespace-nowrap font-bold">+{formatNumber(stamp.result.pendingPoints)}P</span>는 확인 후 함께
              적립돼요.
            </p>
            <p>최근 7일 동안 {formatNumber(stamp.result.attendedLast7)}번 출석했어요.</p>
          </Notice>
        ) : stamp.kind === 'done' && stamp.result.capReached ? (
          <Notice tone="mint" title="오늘 출석 완료" icon={<Check size={18} strokeWidth={1.8} aria-hidden="true" />}>
            <p>{errorMessages.DAILY_CAP_REACHED} 출석 기록은 그대로 남아요.</p>
            <p>최근 7일 동안 {formatNumber(stamp.result.attendedLast7)}번 출석했어요.</p>
          </Notice>
        ) : stamp.kind === 'done' ? (
          <>
            <Hero
              label="출석 도장 적립"
              value={`+${formatNumber(stamp.result.points)}`}
              unit="P"
              caption={`최근 7일 동안 ${formatNumber(stamp.result.attendedLast7)}번 출석했어요.`}
            />
            <Notice tone="warn" icon={<Clock size={18} strokeWidth={1.8} aria-hidden="true" />} className="mt-3">
              7일 안에 3번 출석하면 다음 날 보너스가 쌓여요.
            </Notice>
          </>
        ) : stamp.kind === 'already' ? (
          <Notice tone="mint" title="오늘 출석 완료">
            오늘 출석 도장은 이미 찍었어요.
          </Notice>
        ) : stamp.kind === 'no_checkin' ? (
          <Notice title="먼저 참여 인증을 해 주세요">
            <p>오늘 참여 인증을 하면 출석 도장을 찍을 수 있어요.</p>
            <Link href="/checkin" className={buttonClassName({ variant: 'outline', size: 'console', className: 'mt-2' })}>
              QR 인증하러 가기
            </Link>
          </Notice>
        ) : (
          <>
            {stamp.kind === 'error' ? (
              <p role="alert" className="mb-2 text-label font-bold text-danger">
                {stamp.message}
              </p>
            ) : null}
            <Button block onClick={press} disabled={stamp.kind === 'sending'}>
              {stamp.kind === 'sending' ? '도장 찍는 중…' : '출석 도장 찍기'}
            </Button>
          </>
        )}
      </div>

      <div className="mt-3">
        {checkinId ? (
          <Link href={`/checkin/done?id=${encodeURIComponent(checkinId)}`} className={buttonClassName({ variant: 'outline', block: true })}>
            다음 · 어땠나요?
          </Link>
        ) : (
          <Link href="/" className={buttonClassName({ variant: 'outline', block: true })}>
            홈으로
          </Link>
        )}
      </div>
    </main>
  );
}
