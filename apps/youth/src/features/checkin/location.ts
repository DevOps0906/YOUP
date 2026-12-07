export interface Coords {
  lat: number;
  lng: number;
}

export type LocationFailure = 'denied' | 'unavailable';

/** 현재 위치 한 번 읽기. 실패하면 'denied' | 'unavailable'로 거절한다. */
export function locate(): Promise<Coords> {
  return new Promise((resolve, reject: (reason: LocationFailure) => void) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject('unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => reject(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  });
}

export function isLocationFailure(value: unknown): value is LocationFailure {
  return value === 'denied' || value === 'unavailable';
}
