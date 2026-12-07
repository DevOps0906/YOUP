import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { FeedbackScreen } from '@/features/feedback/FeedbackScreen';

export default function CheckinDonePage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={2} /></div>}>
      <FeedbackScreen />
    </Suspense>
  );
}
