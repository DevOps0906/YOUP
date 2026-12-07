'use client';

import { useMemo } from 'react';
import { create } from 'qrcode';
import { cx } from '@youp/ui';

const QUIET_ZONE = 2;

/** 서버가 준 payload만 그린다(비밀값 없음). 남색 칸 + 흰 바탕, 토큰 색 클래스만 사용. */
export function QrGrid({ payload, label, dimmed = false }: { payload: string; label: string; dimmed?: boolean }) {
  const { size, path } = useMemo(() => {
    const { modules } = create(payload, { errorCorrectionLevel: 'M' });
    let d = '';
    for (let row = 0; row < modules.size; row++) {
      for (let col = 0; col < modules.size; col++) {
        if (modules.data[row * modules.size + col]) d += `M${col + QUIET_ZONE} ${row + QUIET_ZONE}h1v1h-1z`;
      }
    }
    return { size: modules.size + QUIET_ZONE * 2, path: d };
  }, [payload]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className={cx('block size-full', dimmed && 'opacity-20')}
    >
      <rect width={size} height={size} className="fill-surface" />
      <path d={path} className="fill-navy" />
    </svg>
  );
}
