'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Button, Card, ErrorState, Notice, Segmented, Spinner, Tag } from '@youp/ui';
import { api, errorMessage, useApi } from '@/lib/api';
import { ROLE_LABEL, session, setDisplayRole, type ConsoleRole } from '@/lib/session';

const ACCOUNT_RE = /^[a-z0-9_-]{1,40}$/;

const ROLE_HELP: Record<ConsoleRole, string> = {
  admin: 'L3 제안(포인트 규칙 변경)까지 승인할 수 있어요.',
  manager: 'L2 제안 승인과 적립 보류 결정을 할 수 있어요.',
  viewer: '현황과 목록만 봐요. 승인·적립 결정은 할 수 없어요.',
};

const ROLES: ConsoleRole[] = ['admin', 'manager', 'viewer'];

export function OperatorLogin() {
  const router = useRouter();
  const config = useApi('auth-config', () => api.auth.config());
  const [account, setAccount] = useState('operator1');
  const [role, setRole] = useState<ConsoleRole>('manager');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  useEffect(() => {
    if (session.get()) router.replace('/');
  }, [router]);

  const accountValid = ACCOUNT_RE.test(account);
  const mockOn = config.data?.mode === 'mock';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!mockOn || !accountValid) return;
    setBusy(true);
    setFailure('');
    try {
      const res = await api.auth.mockOperatorLogin({ account, orgRole: role });
      session.set({ accessToken: res.accessToken, expiresAt: res.expiresAt, userId: res.userId, mode: 'mock' });
      setDisplayRole(role);
      router.replace('/');
    } catch (err) {
      setFailure(errorMessage(err));
      setBusy(false);
    }
  }

  let status = null;
  if (!config.data) {
    status = config.error ? (
      <ErrorState description={errorMessage(config.error)} onRetry={config.reload} size="console" />
    ) : (
      <Spinner label="로그인 방식 확인 중" />
    );
  } else if (!mockOn) {
    status = (
      <Notice tone="neutral" title="테스트 로그인이 꺼져 있어요">
        api가 테스트 모드(AUTH_MOCK=1)일 때만 쓸 수 있어요. 실제 운영자 로그인은 준비 중이에요.
      </Notice>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg-console px-5 py-7">
      <Card padding="console" className="w-full max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-2">
            <Tag tone="warn" className="self-start">
              테스트 로그인
            </Tag>
            <h1 className="text-title font-extrabold">YOUP 기관 콘솔</h1>
            <p className="text-body text-sub">실제 계정과 연결되지 않는 테스트 모드예요.</p>
          </div>

          {status}

          <fieldset disabled={!mockOn || busy} className="flex flex-col gap-5">
            <label className="flex flex-col gap-1.5">
              <span className="text-label font-bold text-sub">테스트 계정 이름</span>
              <input
                value={account}
                onChange={(e) => setAccount(e.target.value.trim())}
                autoComplete="username"
                spellCheck={false}
                aria-invalid={!accountValid}
                aria-describedby="account-help"
                className="h-11 rounded-button-console border border-line bg-surface px-3 text-body"
              />
              <span id="account-help" className={accountValid ? 'text-caption text-muted' : 'text-caption text-danger'}>
                영문 소문자·숫자·_·- 1~40자. 같은 이름이면 같은 테스트 운영자예요.
              </span>
            </label>

            <div className="flex flex-col gap-2">
              <span className="text-label font-bold text-sub">역할</span>
              <Segmented
                label="역할"
                block
                value={role}
                onChange={setRole}
                options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              />
              <ul className="flex flex-col gap-1">
                {ROLES.map((r) => (
                  <li key={r} className={r === role ? 'text-caption font-bold text-ink' : 'text-caption text-muted'}>
                    {ROLE_LABEL[r]}: {ROLE_HELP[r]}
                  </li>
                ))}
              </ul>
            </div>

            {failure ? (
              <p role="alert" className="text-label font-bold text-danger">
                {failure}
              </p>
            ) : null}

            <Button type="submit" size="console" block disabled={!mockOn || !accountValid || busy}>
              {busy ? '로그인 중…' : '테스트 로그인'}
            </Button>
          </fieldset>
        </form>
      </Card>
    </main>
  );
}
