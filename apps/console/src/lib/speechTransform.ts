import { splitForSpeech, toSpeechText } from '@youp/core';

/** 화면 글 → 읽을 문장 배열(AGENTS 4장: 읽는 문장은 toSpeechText). 렌더마다 새 함수를 만들지 않게 모듈 상수로 둔다. */
export const speechTransform = (t: string) => splitForSpeech(toSpeechText(t));
