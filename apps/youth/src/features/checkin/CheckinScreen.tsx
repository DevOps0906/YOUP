'use client';

import type { IScannerControls } from '@zxing/browser';
import type { ErrorCode } from '@youp/core';
import { errorMessages, parseQrPayload } from '@youp/core';
import { Button, Card, Notice, Spinner, TopBar, buttonClassName, cx } from '@youp/ui';
import { MapPin } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ListenButton } from '@/components/ListenButton';
import { api } from '@/lib/api';
import { joinSentences } from '@/lib/speechText';
import { getDeviceId } from '@/lib/device';
import { errorCode } from '@/lib/errors';
import { handleAuthError } from '@/lib/session';
import { isLocationFailure, locate } from './location';
import type { Coords } from './location';

type FailReason = ErrorCode | 'LOCATION_DENIED' | 'LOCATION_UNAVAILABLE';
type Phase = { kind: 'scan' } | { kind: 'manual' } | { kind: 'submitting' } | { kind: 'failed'; reason: FailReason };
type LocationState = 'pending' | 'ok' | 'denied' | 'unavailable';
type CameraState = 'starting' | 'on' | 'blocked';

const FAIL_TITLES: Partial<Record<FailReason, string>> = {
  QR_EXPIRED: 'QR이 바뀌었어요',
  OUT_OF_RANGE: '행사장과 조금 떨어져 있어요',
  ALREADY_CHECKED_IN: '이미 인증했어요',
  QR_INVALID: 'YOUP 현장 QR이 아니에요',
  EVENT_NOT_OPEN: '지금은 인증할 수 없어요',
  LOCATION_DENIED: '위치 권한이 필요해요',
  LOCATION_UNAVAILABLE: '위치를 확인하지 못했어요',
};

function failMessage(reason: FailReason): string {
  if (reason === 'LOCATION_DENIED') return '설정에서 위치 권한을 허용한 뒤 다시 시도해 주세요. 위치는 행사장 근처인지 확인할 때만 써요.';
  if (reason === 'LOCATION_UNAVAILABLE') return '위치를 잡는 데 시간이 걸리고 있어요. 밖이나 창가에서 다시 시도해 주세요.';
  return errorMessages[reason];
}

/** QR 인증. 성공하면 버튼 없이 출석 도장 화면으로 자동 이동한다. */
export function CheckinScreen() {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: 'scan' });
  const [camera, setCamera] = useState<CameraState>('starting');
  const [location, setLocation] = useState<LocationState>('pending');
  const [scanKey, setScanKey] = useState(0);
  const coordsRef = useRef<Coords | null>(null);
  const busyRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  const refreshLocation = useCallback(async (): Promise<Coords> => {
    setLocation('pending');
    try {
      const coords = await locate();
      coordsRef.current = coords;
      setLocation('ok');
      return coords;
    } catch (reason) {
      setLocation(isLocationFailure(reason) ? reason : 'unavailable');
      throw reason;
    }
  }, []);

  useEffect(() => {
    refreshLocation().catch(() => undefined);
  }, [refreshLocation]);

  const submit = useCallback(
    async (text: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        const qr = parseQrPayload(text);
        if (!qr) {
          setPhase({ kind: 'failed', reason: 'QR_INVALID' });
          return;
        }
        setPhase({ kind: 'submitting' });
        let coords = coordsRef.current;
        if (!coords) {
          try {
            coords = await refreshLocation();
          } catch (reason) {
            setPhase({ kind: 'failed', reason: reason === 'denied' ? 'LOCATION_DENIED' : 'LOCATION_UNAVAILABLE' });
            return;
          }
        }
        const res = await api.checkin({ ...qr, lat: coords.lat, lng: coords.lng, deviceId: getDeviceId() });
        const query = new URLSearchParams({ checkin: res.checkinId, title: res.eventTitle });
        if (res.status === 'held') query.set('held', '1');
        else query.set('points', String(res.points));
        router.replace(`/checkin/attendance?${query.toString()}`);
      } catch (err) {
        if (handleAuthError(err)) return;
        setPhase({ kind: 'failed', reason: errorCode(err) ?? 'INTERNAL' });
      } finally {
        busyRef.current = false;
      }
    },
    [refreshLocation, router],
  );

  const submitRef = useRef(submit);
  submitRef.current = submit;

  const scanning = phase.kind === 'scan';
  useEffect(() => {
    if (!scanning) return;
    const video = videoRef.current;
    if (!video) return;
    let stopped = false;
    let controls: IScannerControls | null = null;
    (async () => {
      try {
        const { BrowserQRCodeReader } = await import('@zxing/browser');
        if (stopped) return;
        const reader = new BrowserQRCodeReader();
        const c = await reader.decodeFromVideoDevice(undefined, video, (result, _err, ctrl) => {
          if (!result || stopped) return;
          stopped = true;
          ctrl.stop();
          void submitRef.current(result.getText());
        });
        if (stopped) c.stop();
        else {
          controls = c;
          setCamera('on');
        }
      } catch {
        if (!stopped) setCamera('blocked');
      }
    })();
    return () => {
      stopped = true;
      controls?.stop();
    };
  }, [scanning, scanKey]);

  const rescan = () => {
    setCamera('starting');
    setPhase({ kind: 'scan' });
    setScanKey((k) => k + 1);
  };
  const openManual = () => setPhase({ kind: 'manual' });

  const showManual = phase.kind === 'manual' || (scanning && camera === 'blocked');

  return (
    <main className="px-5">
      <TopBar title="QR 인증" />
      <h2 className="mt-3 text-title font-extrabold text-ink">입구의 QR을 비춰 주세요</h2>
      <p className="mt-1 text-body font-medium text-sub">1분마다 바뀌는 QR과 위치로 참여를 확인해요.</p>

      <LocationBadge state={location} onRetry={() => refreshLocation().catch(() => undefined)} />

      {phase.kind === 'failed' ? (
        <FailurePanel reason={phase.reason} onRescan={rescan} onManual={openManual} />
      ) : showManual ? (
        <>
          {camera === 'blocked' ? (
            <Notice title="카메라를 쓸 수 없어요" className="mt-4">
              카메라 권한이 꺼져 있거나 카메라를 찾지 못했어요. QR 내용을 직접 넣어도 인증할 수 있어요.
            </Notice>
          ) : null}
          <ManualForm onSubmit={(text) => void submit(text)} />
          <Button variant="text" block className="mt-2" onClick={rescan}>
            {camera === 'blocked' ? '카메라 다시 켜기' : '카메라로 비추기'}
          </Button>
        </>
      ) : (
        <>
          <div className="relative mt-4 aspect-square w-full overflow-hidden rounded-hero bg-navy">
            {scanning ? (
              <video ref={videoRef} muted playsInline aria-label="QR을 비추는 카메라 화면" className="size-full object-cover" />
            ) : null}
            {camera === 'starting' && scanning ? (
              <p className="absolute inset-0 flex items-center justify-center text-label font-bold text-navy-sub">카메라를 켜는 중이에요</p>
            ) : null}
            {phase.kind === 'submitting' ? (
              <div className="absolute inset-0 flex items-center justify-center text-surface">
                <Spinner label="인증하는 중" />
              </div>
            ) : null}
          </div>
          <p role="status" className="mt-3 text-center text-label font-medium text-sub">
            {phase.kind === 'submitting' ? '인증하고 있어요. 잠시만 기다려 주세요.' : 'QR이 네모 안에 들어오면 자동으로 인증돼요.'}
          </p>
          <Button variant="outline" block className="mt-3" onClick={openManual} disabled={phase.kind === 'submitting'}>
            QR 내용 직접 입력
          </Button>
        </>
      )}
    </main>
  );
}

function LocationBadge({ state, onRetry }: { state: LocationState; onRetry: () => void }) {
  const text = {
    pending: '위치 확인 중',
    ok: '위치 확인됨',
    denied: '위치 권한이 꺼져 있어요',
    unavailable: '위치를 아직 못 찾았어요',
  }[state];
  return (
    <div className="mt-3 flex items-center gap-2">
      <span
        role="status"
        className={cx(
          'inline-flex items-center gap-1 rounded-pill px-3 py-1 text-label font-bold',
          state === 'ok' ? 'bg-primary-soft text-primary' : 'bg-divider text-sub',
        )}
      >
        <MapPin size={16} strokeWidth={1.8} aria-hidden="true" />
        {text}
      </span>
      {state === 'denied' || state === 'unavailable' ? (
        <button type="button" onClick={onRetry} className="inline-flex min-h-11 items-center px-2 text-label font-bold text-primary">
          다시 확인
        </button>
      ) : null}
    </div>
  );
}

function FailurePanel({ reason, onRescan, onManual }: { reason: FailReason; onRescan: () => void; onManual: () => void }) {
  const offerManual = reason === 'OUT_OF_RANGE' || reason === 'QR_INVALID' || reason === 'LOCATION_UNAVAILABLE';
  const title = FAIL_TITLES[reason] ?? '인증하지 못했어요';
  const message = failMessage(reason);
  return (
    <Card as="section" className="mt-4" role="alert" aria-labelledby="fail-title">
      <h3 id="fail-title" className="text-section font-extrabold text-ink">
        {title}
      </h3>
      <p className="mt-1 text-body font-medium text-sub">{message}</p>
      <ListenButton className="mt-2" text={joinSentences([title, message])} />
      {reason === 'ALREADY_CHECKED_IN' ? (
        <Link href="/checkin/attendance" className={buttonClassName({ block: true, className: 'mt-4' })}>
          출석 도장 보러 가기
        </Link>
      ) : (
        <Button block className="mt-4" onClick={onRescan}>
          다시 비추기
        </Button>
      )}
      {offerManual ? (
        <Button variant="outline" block className="mt-2" onClick={onManual}>
          QR 내용 직접 입력
        </Button>
      ) : null}
    </Card>
  );
}

function ManualForm({ onSubmit }: { onSubmit: (text: string) => void }) {
  const [value, setValue] = useState('');
  const inputId = useId();
  const helpId = useId();
  const handle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (value.trim()) onSubmit(value);
  };
  return (
    <form onSubmit={handle} className="mt-4">
      <label htmlFor={inputId} className="text-label font-bold text-ink">
        QR 내용 직접 입력
      </label>
      <input
        id={inputId}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-describedby={helpId}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="youp:c:…"
        className="mt-1 h-12.5 w-full rounded-button-app border border-line bg-surface px-4 text-body text-ink"
      />
      <p id={helpId} className="mt-1 text-caption font-medium text-sub">
        현장 화면의 QR 아래 적힌 내용을 그대로 넣어 주세요.
      </p>
      <Button type="submit" block className="mt-3" disabled={!value.trim()}>
        인증하기
      </Button>
    </form>
  );
}
