import { PageHeader } from '@/components/PageHeader';
import { AgentsBoard } from '@/features/agents/AgentsBoard';

export const metadata = { title: 'AI 에이전트 · YOUP 기관 콘솔' };

export default function AgentsPage() {
  return (
    <>
      <PageHeader title="AI 에이전트" description="에이전트별 권한과 마지막 실행, 이번 달 LLM 비용과 상한을 봐요." />
      <AgentsBoard />
    </>
  );
}
