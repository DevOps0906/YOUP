import { Button, Card, EmptyState } from '@youp/ui';
import { PageHeader } from '@/components/PageHeader';

export const metadata = { title: '준비 중 · YOUP 기관 콘솔' };

export default function SoonPage() {
  return (
    <>
      <PageHeader title="준비 중" />
      <Card padding="console">
        <EmptyState
          title="이 메뉴는 아직 준비 중이에요."
          description="행사·미션, 단계·사다리, 포인트·예산, 설문 집계, AI 에이전트, 성과 리포트, 감사 로그는 다음 작업에서 열려요."
          action={
            <Button href="/" size="console">
              현황으로 가기
            </Button>
          }
        />
      </Card>
    </>
  );
}
