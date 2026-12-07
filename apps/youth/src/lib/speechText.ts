/** 소리로 읽을 문장 조립 도우미. 값은 서버 응답 그대로 쓰고 읽는 순서·말투만 정한다. */

const TIME_ZONE = 'Asia/Seoul';

const speechParts = new Intl.DateTimeFormat('ko-KR', {
  timeZone: TIME_ZONE,
  month: 'numeric',
  day: 'numeric',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** 날짜는 '12월 14일 토요일', 시각은 '14:00' 그대로 — 시각 읽기(오후 두 시)는 core toSpeechText가 맡는다. */
function spokenParts(iso: string) {
  const map: Record<string, string> = {};
  for (const p of speechParts.formatToParts(new Date(iso))) map[p.type] = p.value;
  return {
    date: `${map.month ?? ''}월 ${map.day ?? ''}일 ${map.weekday ?? ''}`,
    time: `${map.hour ?? '00'}:${map.minute ?? '00'}`,
  };
}

/** 원문 일시를 읽을 문장으로. 예: 12월 14일 토요일 14:00부터 16:00까지 → (toSpeechText) 오후 두 시부터 오후 네 시까지 */
export function eventTimeForSpeech(startsAt: string | null, endsAt: string | null, isOngoing: boolean): string {
  if (!startsAt) return isOngoing ? '상시 운영' : '일정 미정';
  const start = spokenParts(startsAt);
  if (!endsAt) return `${start.date} ${start.time}`;
  const end = spokenParts(endsAt);
  if (end.date === start.date) return `${start.date} ${start.time}부터 ${end.time}까지`;
  return `${start.date} ${start.time}부터 ${end.date}까지`;
}

/** 문장 끝에 마침표가 없으면 붙인다(문장 단위로 끊어 읽기 위해). */
export function sentence(text: string): string {
  const t = text.trim();
  if (!t) return '';
  return /[.?!。]$/.test(t) ? t : `${t}.`;
}

export function joinSentences(parts: ReadonlyArray<string | null | undefined | false>): string {
  return parts
    .filter((p): p is string => typeof p === 'string' && p.trim() !== '')
    .map(sentence)
    .join(' ');
}

export const ORDINALS = ['첫 번째', '두 번째', '세 번째', '네 번째', '다섯 번째'] as const;
