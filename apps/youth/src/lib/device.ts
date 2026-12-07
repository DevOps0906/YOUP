const STORAGE_KEY = 'youp.deviceId';

function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** 이 기기의 ID. 한 번 만들면 localStorage에 두고 계속 쓴다. */
export function getDeviceId(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved.length >= 8) return saved;
    const id = randomId();
    localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    return randomId();
  }
}
