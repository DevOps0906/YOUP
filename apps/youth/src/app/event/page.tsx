import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { PreviewScreen } from '@/features/preview/PreviewScreen';

export default function EventPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards /></div>}>
      <PreviewScreen />
    </Suspense>
  );
}
