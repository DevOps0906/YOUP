'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'next/navigation';
import { KioskQrV2Response } from '@youp/core/contracts/checkin-code';
import { Button, Card, EmptyState, ListenButton, Notice, Spinner } from '@youp/ui';
import { API_BASE_URL } from '@/lib/api';
import { speechTransform } from '@/lib/speechTransform';
import { QrGrid } from './QrGrid';

/** 기기 키는 이 기기 localStorage에만 둔다(빌드·저장소에 넣지 않음). */
const STORAGE_KEY = 'youp.kiosk.deviceKey';
const RETRY_MS = 5_000;
/** 만료 직후 서버 단계가 바뀐 뒤 받도록 약간 늦춘다 */
const REFRESH_DELAY_MS = 500;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Problem = 'offline' | 'server' | 'badKey' | 'badSite' | null;

class KioskHttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function fetchToken(site: string, deviceKey: string, signal: AbortSignal): Promise<KioskQrV2Response> {
  const url = `${API_BASE_URL.replace(/\/$/, '')}/api/kiosk/qr-token?${new URLSearchParams({ site }).toString()}`;
  const res = await fetch(url, { headers: { accept: 'application/json', 'x-kiosk-key': deviceKey }, cache: 'no-store', signal });
  if (!res.ok) throw new KioskHttpError(res.status);
  return KioskQrV2Response.parse(await res.json());
}

const SPOKEN_DIGITS = ['공', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];

/** 화면 표시: '123456' → '123 456' */
function displayCode(code: string): string {
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}

/** 읽기: 한 자리씩 '일 이 삼, 사 오 육' (toSpeechText가 큰 수로 읽지 않게 앱에서 조립) */
function spokenCode(code: string): string {
  const d = [...code].map((c) => SPOKEN_DIGITS[Number(c)] ?? c);
  return `${d.slice(0, 3).join(' ')}, ${d.slice(3).join(' ')}`;
}

function KeyForm({ onSave, invalid }: { onSave: (key: string) => void; invalid: boolean }) {
  const [value, setValue] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const key = value.trim();
    if (key) onSave(key);
  }
  return (
    <Card padding="console" className="w-full max-w-md">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <h1 className="text-title font-extrabold">현장 QR 기기 등록</h1>
        <p className="text-body text-sub">기관에서 받은 기기 키를 한 번만 입력하면 이 기기에 저장돼요.</p>
        {invalid ? (
          <p role="alert" className="text-label font-bold text-danger">
            기기 키가 맞지 않거나 이 스팟에 등록되지 않았어요. 다시 입력해 주세요.
          </p>
        ) : null}
        <label className="flex flex-col gap-1.5">
          <span className="text-label font-bold text-sub">기기 키</span>
          <input
            type="password"
            autoComplete="off"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="h-11 rounded-button-console border border-line bg-surface px-3 text-body"
          />
        </label>
        <Button type="submit" size="console" block disabled={!value.trim()}>
          저장하고 QR 띄우기
        </Button>
      </form>
    </Card>
  );
}

function KioskScreen({ site }: { site: string }) {
  const [deviceKey, setDeviceKey] = useState<string | null | undefined>(undefined);
  const [badKey, setBadKey] = useState(false);
  const [qr, setQr] = useState<KioskQrV2Response | null>(null);
  const [problem, setProblem] = useState<Problem>(null);
  const [now, setNow] = useState(() => Date.now());
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setDeviceKey(window.localStorage.getItem(STORAGE_KEY));
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(id);
  }, []);

  const saveKey = useCallback((key: string) => {
    window.localStorage.setItem(STORAGE_KEY, key);
    setBadKey(false);
    setDeviceKey(key);
  }, []);

  const resetKey = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setQr(null);
    setDeviceKey(null);
  }, []);

  useEffect(() => {
    if (!deviceKey) return;
    const key = deviceKey;
    const controller = new AbortController();
    let stopped = false;

    const schedule = (ms: number) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void load(), Math.max(ms, 1_000));
    };

    async function load() {
      try {
        const next = await fetchToken(site, key, controller.signal);
        if (stopped) return;
        setQr(next);
        setProblem(null);
        schedule(new Date(next.expiresAt).getTime() - Date.now() + REFRESH_DELAY_MS);
      } catch (err) {
        if (stopped) return;
        if (err instanceof KioskHttpError && (err.status === 401 || err.status === 403)) {
          window.localStorage.removeItem(STORAGE_KEY);
          setBadKey(true);
          setQr(null);
          setDeviceKey(null);
          return;
        }
        if (err instanceof KioskHttpError && (err.status === 400 || err.status === 404)) {
          setProblem('badSite');
          return;
        }
        setProblem(navigator.onLine ? 'server' : 'offline');
        schedule(RETRY_MS);
      }
    }

    const onOnline = () => void load();
    window.addEventListener('online', onOnline);
    void load();
    return () => {
      stopped = true;
      controller.abort();
      window.clearTimeout(timer.current);
      window.removeEventListener('online', onOnline);
    };
  }, [deviceKey, site]);

  if (deviceKey === undefined) return <Spinner />;
  if (deviceKey === null) return <KeyForm onSave={saveKey} invalid={badKey} />;

  if (problem === 'badSite') {
    return (
      <Card padding="console" className="w-full max-w-md">
        <EmptyState
          title="이 스팟의 QR을 만들 수 없어요."
          description="주소의 site 값이 맞는지, 행사가 진행 중인지 기관 담당자에게 확인해 주세요."
          action={
            <Button size="console" variant="outline" onClick={resetKey}>
              기기 키 다시 입력
            </Button>
          }
        />
      </Card>
    );
  }

  const expiresAt = qr ? new Date(qr.expiresAt).getTime() : 0;
  const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
  const expired = !qr || remaining === 0;

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-6 text-center">
      <div>
        <p className="text-section font-bold text-sub">{qr?.label ?? '현장 QR'}</p>
        <h1 className="mt-1 text-title-md font-extrabold desktop:text-title-lg">{qr?.eventTitle ?? 'QR을 불러오는 중이에요'}</h1>
      </div>

      <div className="size-100 max-w-full rounded-hero border border-line bg-surface p-4">
        {qr ? (
          <QrGrid payload={qr.payload} label={`${qr.eventTitle} 참여 인증 QR`} dimmed={expired} />
        ) : (
          <div className="flex size-full items-center justify-center">
            <Spinner label="QR을 받아 오는 중" />
          </div>
        )}
      </div>

      <p className="text-title font-extrabold" aria-live="off">
        {qr && !expired ? (
          <>
            다음 QR까지 <span className="whitespace-nowrap tabular-nums text-console-primary">{remaining}초</span>
          </>
        ) : (
          '새 QR을 받는 중이에요'
        )}
      </p>
      <p className="text-body-lg text-sub">YOUP 앱 ‘인증’ 탭에서 이 QR을 비춰 주세요. QR은 1분마다 바뀌어요.</p>

      {qr ? (
        <section aria-labelledby="site-code-title" className="flex flex-col items-center gap-1">
          <h2 id="site-code-title" className="text-section font-bold text-sub">
            현장 코드
          </h2>
          <p
            className="whitespace-nowrap font-extrabold tabular-nums text-hero-lg text-ink"
            aria-label={`현장 코드 ${[...qr.code].join(' ')}`}
          >
            {expired ? '··· ···' : displayCode(qr.code)}
          </p>
          <p className="text-body-lg text-sub">위치 확인이 안 되면 앱에 이 숫자를 넣어 주세요.</p>
        </section>
      ) : null}

      {problem ? (
        <Notice tone="warn" role="status" title={problem === 'offline' ? '인터넷 연결이 끊겼어요' : '새 QR을 받지 못했어요'} className="w-full text-left">
          {problem === 'offline'
            ? '연결되면 자동으로 새 QR을 받아요. 그동안 화면의 QR은 인증되지 않을 수 있어요.'
            : '5초마다 다시 시도하고 있어요. 계속되면 기관 담당자에게 알려 주세요.'}
        </Notice>
      ) : null}

      {qr ? (
        <ListenButton
          size="lg"
          label="음성 안내"
          text={`휴대폰의 YOUP 앱으로 이 QR을 비춰 주세요. ${qr.label}, ${qr.eventTitle}. 위치 확인이 안 되면 앱에 현장 코드를 넣어 주세요. 현장 코드는 ${spokenCode(qr.code)}.`}
          transform={speechTransform}
        />
      ) : null}

      <Button size="console" variant="text" onClick={resetKey}>
        기기 키 다시 입력
      </Button>
    </div>
  );
}

export function KioskQr() {
  const site = useSearchParams().get('site') ?? '';
  return (
    <main className="flex min-h-screen items-center justify-center bg-bg-console px-8 py-7">
      {UUID_RE.test(site) ? (
        <KioskScreen key={site} site={site.toLowerCase()} />
      ) : (
        <Card padding="console" className="w-full max-w-md">
          <EmptyState title="스팟 주소가 없어요." description="기관에서 받은 현장 QR 주소(/kiosk/qr?site=…)로 열어 주세요." />
        </Card>
      )}
    </main>
  );
}
