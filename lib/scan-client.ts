// Browser-side scan request. Location is only asked for when the QR code has a scan area
// (the server answers 428 + needLocation), so unrestricted QR codes never prompt for GPS.
import type { Position } from '@/lib/geo';

type ScanActivity = { id: number; name: string; group: string; hours: number; organizer?: string };
export type ScanResponse = {
  ok: boolean; status: number;
  data: { error?: string; message?: string; needLocation?: boolean; activity?: ScanActivity };
};

// Current device position, or a polite Thai error message
export function getPosition(): Promise<Position> {
  console.log('[ScanClient][getPosition] START');
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง กรุณาใช้โทรศัพท์มือถือในการสแกน'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pos = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
        console.log('[ScanClient][getPosition] END', { accuracy: coords.accuracy });
        resolve(pos);
      },
      (err) => {
        console.error('[ScanClient][getPosition] ERROR', { code: err.code, message: err.message });
        reject(new Error(err.code === err.PERMISSION_DENIED
          ? 'กรุณาอนุญาตให้เว็บไซต์เข้าถึงตำแหน่งในการตั้งค่าเบราว์เซอร์ แล้วลองใหม่อีกครั้ง'
          : 'ไม่สามารถระบุตำแหน่งได้ กรุณาเปิด GPS / Location แล้วลองใหม่อีกครั้ง'));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
}

async function post(url: string, body: object): Promise<ScanResponse> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (process.env.NODE_ENV === 'development') {
    console.group('[DEV] API Response');
    console.log('URL:', url);
    console.log('Response:', data);
    console.groupEnd();
  }
  return { ok: res.ok, status: res.status, data };
}

export async function postScan(url: string, body: object): Promise<ScanResponse> {
  console.log('[ScanClient][postScan] START', { url });
  const first = await post(url, body);
  if (first.status !== 428 || !first.data.needLocation) {
    console.log('[ScanClient][postScan] END', { status: first.status });
    return first;
  }
  try {
    const location = await getPosition();
    const second = await post(url, { ...body, location });
    console.log('[ScanClient][postScan] END with location', { status: second.status });
    return second;
  } catch (e) {
    return { ok: false, status: 428, data: { error: e instanceof Error ? e.message : String(first.data.error) } };
  }
}
