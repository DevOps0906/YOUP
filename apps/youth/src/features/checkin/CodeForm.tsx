'use client';

import { Button, Notice, Skeleton, buttonClassName, cx } from '@youp/ui';
import Link from 'next/link';
import { useEffect, useId, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { checkinApi } from '@/lib/api-checkin';
import { useApi } from '@/lib/useApi';

interface CodeFormProps {
  busy: boolean;
  /** 서버가 돌려준 안내(틀린 코드 등). 입력하면 사라진다 */
  error: { text: string; key: number } | null;
  onSubmit: (site: string, code: string) => void;
  onCancel: () => void;
}

/**
 * 현장 6자리 코드 인증 (ADR 0008). 위치 확인이 안 될 때 오늘 가는 곳을 고르고
 * 현장 화면 QR 아래의 숫자를 넣는다. 판정은 서버가 한다.
 */
export function CodeForm({ busy, error, onSubmit, onCancel }: CodeFormProps) {
  const sites = useApi(() => checkinApi.sites(), []);
  const [site, setSite] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [shownError, setShownError] = useState<string | null>(error?.text ?? null);
  const codeId = useId();
  const helpId = useId();
  const errorId = useId();
  const groupId = useId();

  useEffect(() => setShownError(error?.text ?? null), [error]);

  const list = sites.data?.sites ?? [];
  useEffect(() => {
    if (list.length === 1 && !site) setSite(list[0]!.id);
  }, [list, site]);

  const ready = site !== null && /^\d{6}$/.test(code) && !busy;
  const handle = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (ready) onSubmit(site, code);
  };

  return (
    <form onSubmit={handle} className="mt-4" aria-busy={busy}>
      <h3 className="text-section font-extrabold text-ink">현장 코드로 인증</h3>
      <p className="mt-1 text-body font-medium text-sub">현장 화면 QR 아래의 6자리 숫자로도 인증할 수 있어요.</p>

      <fieldset className="mt-4" aria-describedby={groupId}>
        <legend className="text-label font-bold text-ink">오늘 가는 곳</legend>
        <p id={groupId} className="sr-only">
          인증할 곳을 하나 골라 주세요.
        </p>
        {sites.loading && !sites.data ? (
          <div aria-busy="true" className="mt-2">
            <Skeleton shape="card" className="h-16" />
          </div>
        ) : sites.error && !sites.data ? (
          <div className="mt-2">
            <ApiErrorState error={sites.error} onRetry={sites.reload} />
          </div>
        ) : list.length === 0 ? (
          <Notice title="오늘 인증할 수 있는 곳이 없어요" className="mt-2">
            <p>신청한 활동이나 오늘 열리는 활동이 있으면 여기에 보여요.</p>
            <Link href="/explore" className={buttonClassName({ variant: 'outline', size: 'console', className: 'mt-2' })}>
              활동 둘러보기
            </Link>
          </Notice>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {list.map((s) => (
              <li key={s.id}>
                <label
                  className={cx(
                    'flex min-h-11 cursor-pointer items-center gap-3 rounded-button-app border px-4 py-3',
                    site === s.id ? 'border-primary bg-primary-soft' : 'border-line bg-surface',
                  )}
                >
                  <input
                    type="radio"
                    name="site"
                    value={s.id}
                    checked={site === s.id}
                    onChange={() => setSite(s.id)}
                    className="size-5 shrink-0 accent-primary"
                  />
                  <span className="min-w-0">
                    <span className="block text-body font-bold text-ink">{s.label}</span>
                    <span className="block text-caption font-medium text-sub">{s.eventTitle}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </fieldset>

      <label htmlFor={codeId} className="mt-4 block text-label font-bold text-ink">
        6자리 숫자
      </label>
      <input
        id={codeId}
        value={code}
        onChange={(e) => {
          setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
          setShownError(null);
        }}
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={6}
        aria-describedby={shownError ? `${helpId} ${errorId}` : helpId}
        aria-invalid={shownError ? true : undefined}
        placeholder="000000"
        className="mt-1 h-12.5 w-full rounded-button-app border border-line bg-surface px-4 text-center text-title font-extrabold text-ink tabular-nums"
      />
      <p id={helpId} className="mt-1 text-caption font-medium text-sub">
        숫자는 1분마다 바뀌어요. 지금 화면에 보이는 숫자를 넣어 주세요.
      </p>
      {shownError ? (
        <p id={errorId} role="alert" className="mt-2 text-label font-bold text-danger">
          {shownError}
        </p>
      ) : null}

      <Button type="submit" block className="mt-4" disabled={!ready}>
        {busy ? '인증하는 중…' : '코드로 인증하기'}
      </Button>
      <Button variant="text" block className="mt-2" onClick={onCancel} disabled={busy}>
        QR로 인증하기
      </Button>
    </form>
  );
}
