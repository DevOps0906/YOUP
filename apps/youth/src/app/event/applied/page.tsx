import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { AppliedScreen } from '@/features/applications/AppliedScreen';

export default function EventAppliedPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={1} /></div>}>
      <AppliedScreen />
    </Suspense>
  );
}
