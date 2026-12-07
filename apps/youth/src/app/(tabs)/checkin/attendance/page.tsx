import { Suspense } from 'react';
import { LoadingCards } from '@/components/StatusViews';
import { AttendanceScreen } from '@/features/attendance/AttendanceScreen';

export default function AttendancePage() {
  return (
    <Suspense fallback={<div className="px-5 pt-14"><LoadingCards count={2} /></div>}>
      <AttendanceScreen />
    </Suspense>
  );
}
