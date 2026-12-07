import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { CouponPassScreen } from '@/features/coupons/CouponPassScreen';

export default function CouponPassPage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={2} /></div>}>
      <CouponPassScreen />
    </Suspense>
  );
}
