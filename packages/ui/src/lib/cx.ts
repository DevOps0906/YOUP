export type ClassValue = string | false | null | undefined | 0;

/** 참인 클래스 문자열만 공백으로 잇는다. */
export function cx(...values: ClassValue[]): string {
  let out = '';
  for (const value of values) {
    if (!value) continue;
    out = out ? `${out} ${value}` : value;
  }
  return out;
}
