import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { HoldScreen } from '@/features/points-hold/HoldScreen';

export default function PointHoldPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={2} /></div>}>
      <HoldScreen />
    </Suspense>
  );
}
