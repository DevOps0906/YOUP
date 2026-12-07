import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { ExploreScreen } from '@/features/explore/ExploreScreen';

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards /></div>}>
      <ExploreScreen />
    </Suspense>
  );
}
