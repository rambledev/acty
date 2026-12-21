// One rule for "can this QR be scanned right now?": used by both scan APIs and by every status badge,
// so what staff see always matches what students get. Client-safe (no server imports).
export type QrScanState = {
  isActive: boolean | null;
  expiredAt: Date | string | null;
  currentUses: number;
  maxUses: number;
  activityStatus: string;
};

// null = scannable; otherwise the reason, worded for users
export function scanBlockReason(qr: QrScanState, now = new Date()): string | null {
  if (qr.isActive === false) return 'QR Code นี้ถูกปิดใช้งานอยู่';
  if (qr.activityStatus !== 'ACTIVE') return 'กิจกรรมนี้ปิดรับการบันทึกแล้ว';
  if (qr.expiredAt && new Date(qr.expiredAt) < now) return 'QR Code หมดอายุแล้ว';
  if (qr.currentUses >= qr.maxUses) return 'QR Code มีผู้สแกนครบจำนวนที่รองรับแล้ว';
  return null;
}
