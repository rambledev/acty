// QR settings sent by staff (create activity, create QR, edit QR): validated once here.
// Server-only (ROTATE_OPTIONS comes from qr-token, which uses node crypto).
import { RADIUS_OPTIONS, parsePosition } from '@/lib/geo';
import { ROTATE_OPTIONS } from '@/lib/qr-token';

export type QrSettingsData = {
  maxUses: number;
  expiredAt: Date | null;
  radiusM: number | null;
  centerLat: number | null;
  centerLng: number | null;
  rotateSec: number | null;
};

export const MAX_USES_LIMIT = 100000;

export function parseQrSettings(b: Record<string, unknown>): { error: string } | { data: QrSettingsData } {
  const maxUses = Number(b.maxUses);
  if (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > MAX_USES_LIMIT) {
    return { error: `จำนวนผู้สแกนสูงสุดต้องอยู่ระหว่าง 1–${MAX_USES_LIMIT.toLocaleString('th-TH')} คน` };
  }
  const expiredAt = b.expiredAt ? new Date(String(b.expiredAt)) : null;
  if (expiredAt && Number.isNaN(expiredAt.getTime())) return { error: 'วันเวลาหมดอายุไม่ถูกต้อง' };

  // Normal mode: no radius, fixed code. Protected: radius + centre (+ rotating code)
  const { radiusM, rotateSec } = b;
  const area = radiusM == null ? null : parsePosition(b.center);
  if (radiusM != null && (!(RADIUS_OPTIONS as readonly unknown[]).includes(radiusM) || !area)) {
    return { error: 'กรุณาเลือกรัศมีและระบุตำแหน่งจุดศูนย์กลาง' };
  }
  if (rotateSec != null && (!(ROTATE_OPTIONS as readonly unknown[]).includes(rotateSec) || !area)) {
    return { error: 'แบบป้องกันต้องเลือกรัศมีและเวลาเปลี่ยน QR Code' };
  }
  return {
    data: {
      maxUses,
      expiredAt,
      radiusM: area ? (radiusM as number) : null,
      centerLat: area?.lat ?? null,
      centerLng: area?.lng ?? null,
      rotateSec: (rotateSec as number | null | undefined) ?? null,
    },
  };
}
