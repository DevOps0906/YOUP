import { splitForSpeech, toSpeechText } from '@youp/core';

/** 화면 글 → 읽을 문장 배열. 렌더마다 새 함수를 만들지 않도록 모듈 상수로 둔다. */
export const speechTransform = (t: string) => splitForSpeech(toSpeechText(t));
