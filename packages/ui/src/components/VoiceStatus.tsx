import { HeartHandshake, Loader, Mic, MicOff, Square, Volume2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../lib/cx';

export type VoiceState = 'idle' | 'speaking' | 'listening' | 'thinking' | 'retry' | 'handoff';

export interface VoiceStatusProps {
  state: VoiceState;
  /** 기본 글자 대신 쓸 문구 */
  label?: string;
  className?: string;
}

const STATE: Record<VoiceState, { icon: LucideIcon; label: string; className: string }> = {
  idle: { icon: Volume2, label: '듣기', className: 'border border-line bg-surface text-ink' },
  speaking: { icon: Square, label: '읽는 중', className: 'border border-primary-soft bg-primary-soft text-primary' },
  listening: { icon: Mic, label: '듣고 있어요', className: 'border border-primary bg-primary text-surface' },
  thinking: { icon: Loader, label: '찾고 있어요', className: 'border border-bg-app bg-bg-app text-sub' },
  retry: { icon: MicOff, label: '잘 못 들었어요', className: 'border border-warn-soft bg-warn-soft text-warn' },
  handoff: { icon: HeartHandshake, label: '함께 이야기할 사람', className: 'border-2 border-primary bg-surface text-ink' },
};

const DOT_DELAYS = ['0s', '0.2s', '0.4s'] as const;

/** 음성 상태 표시(명세 6-2). 아이콘 18 + 13px 700, pill, 높이 32, aria-live. */
export function VoiceStatus({ state, label, className }: VoiceStatusProps) {
  const { icon: Icon, label: defaultLabel, className: toneClass } = STATE[state];
  return (
    <span
      role="status"
      aria-live="polite"
      className={cx(
        'relative inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-pill px-3 text-label font-bold',
        toneClass,
        className,
      )}
    >
      {state === 'listening' ? (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-pill border-2 border-primary animate-voice-pulse" />
      ) : null}
      <Icon size={18} strokeWidth={1.8} aria-hidden="true" className="shrink-0" />
      <span>{label ?? defaultLabel}</span>
      {state === 'thinking' ? (
        <span aria-hidden="true" className="inline-flex items-center gap-0.5">
          {DOT_DELAYS.map((delay) => (
            <span key={delay} className="size-1 rounded-full bg-sub animate-voice-dot" style={{ animationDelay: delay }} />
          ))}
        </span>
      ) : null}
    </span>
  );
}
