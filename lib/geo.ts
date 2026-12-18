// Scan-area check: a QR code may require students to be within a radius of where it was created
export const RADIUS_OPTIONS = [300, 500, 1000, 3000, 5000] as const;
// GPS is rarely exact; forgive up to this much of the student's reported accuracy
const MAX_ACCURACY_ALLOWANCE_M = 100;

export type Position = { lat: number; lng: number; accuracy?: number };

const isCoord = (lat: unknown, lng: unknown) =>
  typeof lat === 'number' && typeof lng === 'number' &&
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

// Body field `location` from the client, or null if missing/invalid
export function parsePosition(v: unknown): Position | null {
  const p = v as Partial<Position> | null | undefined;
  if (!p || !isCoord(p.lat, p.lng)) return null;
  const accuracy = typeof p.accuracy === 'number' && Number.isFinite(p.accuracy) && p.accuracy >= 0 ? p.accuracy : undefined;
  return { lat: p.lat as number, lng: p.lng as number, accuracy };
}

// Great-circle distance in metres (haversine)
export function distanceM(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const radiusLabel = (m: number) => (m >= 1000 ? `${+(m / 1000).toFixed(1)} กม.` : `${m} ม.`);

// null = allowed; otherwise the HTTP status and JSON body to return.
// needLocation tells the client to ask for the device position and retry.
export function checkScanArea(
  qr: { centerLat: number | null; centerLng: number | null; radiusM: number | null },
  location: unknown,
): { status: number; body: { error: string; needLocation?: boolean } } | null {
  console.log('[Geo][checkScanArea] START', { radiusM: qr.radiusM, hasLocation: !!location });
  if (!qr.radiusM || qr.centerLat == null || qr.centerLng == null) return null;
  const pos = parsePosition(location);
  if (!pos) {
    return {
      status: 428,
      body: { error: `กิจกรรมนี้จำกัดพื้นที่การสแกน ${radiusLabel(qr.radiusM)} กรุณาอนุญาตให้เข้าถึงตำแหน่งแล้วลองใหม่อีกครั้ง`, needLocation: true },
    };
  }
  const d = distanceM({ lat: qr.centerLat, lng: qr.centerLng }, pos);
  const allowed = qr.radiusM + Math.min(pos.accuracy ?? 0, MAX_ACCURACY_ALLOWANCE_M);
  console.log('[Geo][checkScanArea] END', { distance: Math.round(d), allowed, accuracy: pos.accuracy });
  if (d <= allowed) return null;
  return {
    status: 403,
    body: { error: `คุณอยู่นอกพื้นที่กิจกรรม (ห่างประมาณ ${radiusLabel(Math.round(d / 10) * 10)} พื้นที่ที่กำหนด ${radiusLabel(qr.radiusM)})` },
  };
}
