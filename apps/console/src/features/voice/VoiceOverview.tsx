'use client';

import { Mic, MessagesSquare, Volume2, type LucideIcon } from 'lucide-react';
import { Button, Card, EmptyState, KVList, KVRow, KpiTile, ListenButton, Notice, Tag } from '@youp/ui';
import { PageHeader } from '@/components/PageHeader';
import { speechTransform } from '@/lib/speechTransform';

interface Stage {
  code: string;
  title: string;
  icon: LucideIcon;
  on: boolean;
  description: string;
  privacy: string;
}

const STAGES: Stage[] = [
  {
    code: 'V0',
    title: '음성으로 듣기',
    icon: Volume2,
    on: true,
    description: '오늘의 할 일·현장 미리보기·어땠나요? 질문을 ‘듣기’를 누를 때만 읽어 줘요.',
    privacy: '기기의 브라우저 음성으로 읽어요. 서버 전송·녹음 없음.',
  },
  {
    code: 'V1',
    title: '음성 소감',
    icon: Mic,
    on: false,
    description: '소감을 말로 남기고, 받아쓴 글을 확인·수정한 뒤 보내요.',
    privacy: '음성은 글로 바꾼 뒤 바로 지우고, 가린 글만 저장해요.',
  },
  {
    code: 'V2',
    title: '음성 길잡이',
    icon: MessagesSquare,
    on: false,
    description: '“오늘 뭐 하지?”를 말로 묻고 추천 1~3개를 들어요. 답은 화면에도 글로 보여요.',
    privacy: '읽기 도구만 써요. 적립·신청·인증은 화면 버튼으로만 해요.',
  },
];

const KPIS: Array<{ label: string; caption: string }> = [
  { label: '음성 소감 수', caption: 'V1부터 집계' },
  { label: '음성 길잡이 대화 수', caption: 'V2부터 집계' },
  { label: '말 끝 → 첫 소리 p50/p95', caption: '목표 1.0초 / 1.5초 이하' },
  { label: '화면 전환율', caption: '음성 대화 중 화면에서 고른 비율' },
  { label: '사람 연결 수', caption: '기관 상담 연결 건수 · 5명 미만은 —' },
];

const CONSENT_TEXT = '말한 소리는 글로 바꾼 뒤 바로 지워요. 받아쓴 글은 확인하고 고친 뒤에 보낼 수 있어요.';

function DecisionNeeded() {
  return <Tag tone="warn">결정 필요</Tag>;
}

function SectionTitle({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} className="mb-3 text-section font-bold">
      {children}
    </h2>
  );
}

export function VoiceOverview() {
  return (
    <>
      <PageHeader title="음성 지원" description="소리는 화면과 함께 써요. 자동으로 읽지 않고, 녹음은 남기지 않아요." />

      <section aria-labelledby="voice-stages" className="mb-6">
        <SectionTitle id="voice-stages">단계</SectionTitle>
        <ul className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-3">
          {STAGES.map((s) => {
            const Icon = s.icon;
            return (
              <Card key={s.code} as="li" padding="console" variant={s.on ? 'default' : 'dashed'} className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Icon size={18} strokeWidth={1.8} aria-hidden="true" className="text-sub" />
                  <h3 className="text-card-title font-bold">
                    <span className="whitespace-nowrap">{s.code}</span> {s.title}
                  </h3>
                  <Tag tone={s.on ? 'blue' : 'neutral'} className="ml-auto">
                    {s.on ? '켜짐' : '준비 중'}
                  </Tag>
                </div>
                <p className="text-table text-ink">{s.description}</p>
                <p className="text-caption text-sub">{s.privacy}</p>
              </Card>
            );
          })}
        </ul>
      </section>

      <div className="mb-6 grid gap-3.5 desktop:grid-cols-2">
        <Card as="section" padding="console" aria-labelledby="voice-policy">
          <SectionTitle id="voice-policy">개인정보 · 보관 정책</SectionTitle>
          <KVList>
            <KVRow label="음성 원본 보관" value="0일(처리 후 바로 삭제)" />
            <KVRow label="받아쓴 글" value="전화번호·이름을 가린 뒤 저장(V1~)" />
            <KVRow label="동의" value="녹음 전 1회 고지·동의, 설정에서 철회" />
            <KVRow
              label="외부 전송"
              value={
                <span className="flex flex-wrap items-center gap-2">
                  기관 협약에 따라 결정 <DecisionNeeded />
                </span>
              }
            />
          </KVList>
        </Card>

        <Card as="section" padding="console" aria-labelledby="voice-crisis" className="flex flex-col gap-3">
          <SectionTitle id="voice-crisis">위기 연결 설정</SectionTitle>
          <p className="text-table text-sub">
            위기의 말은 AI가 아니라 정해진 문장이 받고, 기관 상담으로 연결해요. 운영자에게는 건수만 보여요.
          </p>
          <KVList>
            <KVRow label="기관 상담 링크" value={<DecisionNeeded />} />
            <KVRow label="안내 번호" value={<DecisionNeeded />} />
          </KVList>
          <Notice tone="neutral" title="읽기 전용이에요">
            변경은 L3 제안으로 진행해요. 승인함에서 admin이 승인한 뒤 반영돼요.
          </Notice>
          <Button size="console" variant="outline" disabled className="self-start">
            변경 제안하기
          </Button>
        </Card>
      </div>

      <section aria-labelledby="voice-kpi" className="mb-6">
        <SectionTitle id="voice-kpi">지표</SectionTitle>
        <div className="grid gap-3.5 tablet:grid-cols-2 desktop:grid-cols-[repeat(auto-fit,minmax(220px,1fr))]">
          {KPIS.map((k) => (
            <KpiTile key={k.label} label={k.label} value="—" caption={k.caption} />
          ))}
        </div>
        <Card padding="console" className="mt-3.5">
          <EmptyState title="V1부터 모여요. 개인을 알아볼 수 있는 정보는 모으지 않아요." />
        </Card>
      </section>

      <Card as="section" padding="console" aria-labelledby="voice-consent" className="flex flex-col gap-3">
        <SectionTitle id="voice-consent">동의 문구 미리보기</SectionTitle>
        <p className="rounded-notice bg-bg-console px-4 py-3 text-body text-ink">{CONSENT_TEXT}</p>
        <p className="text-caption text-sub">청년 앱 마이크 화면에 고정으로 보이는 문구예요. ‘듣기’를 누를 때만 이 기기에서 읽어요.</p>
        <ListenButton text={CONSENT_TEXT} transform={speechTransform} />
      </Card>
    </>
  );
}
