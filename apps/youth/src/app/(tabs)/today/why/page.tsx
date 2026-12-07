import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { WhyScreen } from '@/features/recommend-why/WhyScreen';

export default function WhyPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards /></div>}>
      <WhyScreen />
    </Suspense>
  );
}
