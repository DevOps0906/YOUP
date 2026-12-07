import { Suspense } from 'react';
import { Spinner } from '@youp/ui';
import { KioskQr } from '@/features/checkin/KioskQr';

export const metadata = { title: '현장 QR · YOUP' };

export default function KioskQrPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <KioskQr />
    </Suspense>
  );
}
