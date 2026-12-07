import { ApiRequestError, errorMessages } from '@youp/core';
import type { ErrorCode } from '@youp/core';

export function errorCode(err: unknown): ErrorCode | null {
  return err instanceof ApiRequestError ? err.code : null;
}

/** 오류를 화면 안내 문구로 바꾼다. 연결 실패·응답 형식 오류는 INTERNAL 문구. */
export function errorText(err: unknown): string {
  const code = errorCode(err);
  return code ? errorMessages[code] : errorMessages.INTERNAL;
}
