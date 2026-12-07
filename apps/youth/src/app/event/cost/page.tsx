import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { TravelCostScreen } from '@/features/travel-cost/TravelCostScreen';

export default function EventCostPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={2} /></div>}>
      <TravelCostScreen />
    </Suspense>
  );
}
