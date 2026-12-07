'use client';

import type { AuthProvider, LoginResponse, MockLoginRequest } from '@youp/core';
import { Button, Card, Chip, Hero, Notice, Skeleton, Tag, formatNumber } from '@youp/ui';
import type { ButtonVariant } from '@youp/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiErrorState } from '@/components/StatusViews';
import { api } from '@/lib/api';
import { errorText } from '@/lib/errors';
import { session } from '@/lib/session';
import { useApi } from '@/lib/useApi';

type AgeBand = NonNullable<MockLoginRequest['ageBand']>;

const PROVIDERS: ReadonlyArray<{ id: AuthProvider; label: string; variant: ButtonVariant }> = [
  { id: 'kakao', label: '카카오로 시작하기', variant: 'kakao' },
  { id: 'naver', label: '네이버로 시작하기', variant: 'naver' },
  { id: 'apple', label: 'Apple로 시작하기', variant: 'apple' },
  { id: 'google', label: 'Google로 시작하기', variant: 'outline' },
];

const AGE_BANDS: ReadonlyArray<{ value: AgeBand; label: string }> = [
  { value: '19-24', label: '19~24세' },
  { value: '25-29', label: '25~29세' },
  { value: '30-34', label: '30~34세' },
  { value: '35-39', label: '35~39세' },
];

const ACCOUNT_RE = /^[a-z0-9_-]{1,40}$/;

/** 소셜 로그인 가입 — 지금은 테스트(mock) 로그인. 실제 계정과 연결되지 않는다. */
export function SignupScreen() {
  const router = useRouter();
  const config = useApi(() => api.auth.config(), []);
  const [provider, setProvider] = useState<AuthProvider | null>(null);
  const [welcome, setWelcome] = useState<LoginResponse | null>(null);

  useEffect(() => {
    if (session.get()) router.replace('/');
  }, [router]);

  const done = (res: LoginResponse) => {
    session.set({ accessToken: res.accessToken, expiresAt: res.expiresAt, userId: res.userId, mode: 'mock' });
    if (res.isNewUser && res.signupPoints > 0) setWelcome(res);
    else router.replace('/');
  };

  if (welcome) {
    return (
      <main className="px-5 pt-10">
        <div role="status">
          <Hero label="가입을 환영해요" value={`+${formatNumber(welcome.signupPoints)}`} unit="P" caption="가입 포인트가 적립됐어요." />
        </div>
        <Button block className="mt-5" onClick={() => router.replace('/')}>
          시작하기
        </Button>
      </main>
    );
  }

  const mockReady = config.data?.mode === 'mock';
  const providers = new Set(config.data?.providers ?? []);

  return (
    <main className="px-5 pb-10 pt-6">
      <div className="flex flex-col items-start gap-2">
        <Tag tone="warn">테스트 로그인</Tag>
        <p className="text-label font-medium text-sub">실제 계정과 연결되지 않는 테스트 모드예요.</p>
      </div>

      <div className="mt-8">
        <p className="text-display font-extrabold text-primary">YOUP</p>
        <h1 className="mt-2 text-title font-extrabold text-ink">문화예술로 가볍게 첫걸음</h1>
        <p className="mt-1 text-body font-medium text-sub">이름·연락처 없이 소셜 계정 하나로 시작해요.</p>
        <Tag tone="mint" className="mt-3">
          가입하면 웰컴 포인트
        </Tag>
      </div>

      <section aria-label="로그인 방법" className="mt-8">
        {config.loading ? (
          <div aria-busy="true" className="flex flex-col gap-2">
            {PROVIDERS.map((p) => (
              <Skeleton key={p.id} className="h-12.5 rounded-button-app" />
            ))}
          </div>
        ) : config.error || !config.data ? (
          <ApiErrorState error={config.error} onRetry={config.reload} />
        ) : (
          <>
            {!mockReady ? (
              <Notice title="로그인 준비 중" className="mb-3">
                지금은 로그인할 수 없어요. 잠시 후 다시 와 주세요.
              </Notice>
            ) : null}
            <div className="flex flex-col gap-2">
              {PROVIDERS.map((p) => (
                <Button
                  key={p.id}
                  variant={p.variant}
                  block
                  disabled={!mockReady || !providers.has(p.id)}
                  aria-expanded={provider === p.id}
                  onClick={() => setProvider(p.id)}
                >
                  {p.label}
                </Button>
              ))}
            </div>
            {mockReady && provider ? (
              <MockLoginForm
                key={provider}
                provider={provider}
                providerLabel={PROVIDERS.find((p) => p.id === provider)?.label ?? ''}
                onCancel={() => setProvider(null)}
                onDone={done}
              />
            ) : null}
          </>
        )}
      </section>

      <p className="mt-6 text-caption font-medium text-muted">
        시작하면 이용약관과 개인정보 처리방침에 동의하게 돼요. 닉네임·연령대만 저장해요.
      </p>
    </main>
  );
}

function MockLoginForm({
  provider,
  providerLabel,
  onCancel,
  onDone,
}: {
  provider: AuthProvider;
  providerLabel: string;
  onCancel: () => void;
  onDone: (res: LoginResponse) => void;
}) {
  const [account, setAccount] = useState('tester1');
  const [nickname, setNickname] = useState('');
  const [ageBand, setAgeBand] = useState<AgeBand | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const accountId = useId();
  const accountHelpId = useId();
  const nicknameId = useId();
  const ageLabelId = useId();

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const accountValid = ACCOUNT_RE.test(account);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!accountValid || sending) return;
    setSending(true);
    setError(null);
    try {
      const name = nickname.trim();
      const res = await api.auth.mockLogin({
        provider,
        account,
        ...(name ? { nickname: name } : {}),
        ...(ageBand ? { ageBand } : {}),
      });
      onDone(res);
    } catch (err) {
      setError(errorText(err));
      setSending(false);
    }
  };

  return (
    <Card as="section" aria-labelledby={titleId} className="mt-4">
      <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-section font-extrabold text-ink">
        테스트 계정 · {providerLabel.replace('로 시작하기', '')}
      </h2>
      <p className="mt-0.5 text-caption font-medium text-sub">같은 계정 이름으로 다시 들어오면 같은 사용자예요.</p>
      <form onSubmit={submit} noValidate className="mt-3">
        <label htmlFor={accountId} className="text-label font-bold text-ink">
          테스트 계정 이름
        </label>
        <input
          id={accountId}
          value={account}
          onChange={(e) => setAccount(e.target.value)}
          aria-invalid={!accountValid}
          aria-describedby={accountHelpId}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={40}
          className="mt-1 h-12.5 w-full rounded-button-app border border-line bg-surface px-4 text-body text-ink"
        />
        <p id={accountHelpId} className={accountValid ? 'mt-1 text-caption font-medium text-sub' : 'mt-1 text-caption font-bold text-danger'}>
          영어 소문자·숫자·_·- 로 40자까지 써 주세요.
        </p>

        <label htmlFor={nicknameId} className="mt-4 block text-label font-bold text-ink">
          닉네임 (선택)
        </label>
        <input
          id={nicknameId}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          maxLength={20}
          autoComplete="nickname"
          className="mt-1 h-12.5 w-full rounded-button-app border border-line bg-surface px-4 text-body text-ink"
        />

        <p id={ageLabelId} className="mt-4 text-label font-bold text-ink">
          연령대 (선택)
        </p>
        <div role="group" aria-labelledby={ageLabelId} className="mt-1 flex flex-wrap gap-2">
          {AGE_BANDS.map((a) => (
            <Chip key={a.value} on={ageBand === a.value} onClick={() => setAgeBand((cur) => (cur === a.value ? null : a.value))}>
              {a.label}
            </Chip>
          ))}
        </div>

        {error ? (
          <Notice role="alert" className="mt-4">
            {error}
          </Notice>
        ) : null}

        <Button type="submit" block className="mt-5" disabled={!accountValid || sending}>
          {sending ? '들어가는 중…' : '테스트 계정으로 시작하기'}
        </Button>
        <Button variant="text" block className="mt-1" onClick={onCancel}>
          다른 방법 고르기
        </Button>
      </form>
    </Card>
  );
}
