// Rotating QR codes: the scan URL is /scan/<code>.<token>, where token changes every rotateSec seconds.
// A photo forwarded to a friend stops working soon after, because only the current and previous token pass.
import { createHmac } from 'crypto';

export const ROTATE_OPTIONS = [30, 60, 120] as const;
const SECRET = process.env.SESSION_SECRET || 'your-super-secret-session-key-change-this';

const slotAt = (rotateSec: number, now: number) => Math.floor(now / 1000 / rotateSec);
const sign = (code: string, slot: number) =>
  createHmac('sha256', SECRET).update(`${code}:${slot}`).digest('base64url').slice(0, 16);

// Current token and seconds until it changes
export function currentToken(code: string, rotateSec: number, now = Date.now()) {
  const slot = slotAt(rotateSec, now);
  return { token: sign(code, slot), nextInSec: (slot + 1) * rotateSec - Math.floor(now / 1000) };
}

// "<code>.<token>" → parts; a plain code has no token
export function splitScanCode(raw: string) {
  const [code, token = ''] = raw.trim().split('.');
  return { code, token };
}

// null = allowed; otherwise the HTTP status and JSON body to return
export function checkQrToken(qr: { code: string; rotateSec: number | null }, token: string, now = Date.now()) {
  console.log('[QrToken][checkQrToken] START', { rotateSec: qr.rotateSec, hasToken: !!token });
  if (!qr.rotateSec) return null;
  const slot = slotAt(qr.rotateSec, now);
  const ok = !!token && (token === sign(qr.code, slot) || token === sign(qr.code, slot - 1));
  console.log('[QrToken][checkQrToken] END', { ok });
  return ok ? null : { status: 400, body: { error: 'QR Code นี้หมดเวลาแล้ว กรุณาสแกน QR Code ที่แสดงอยู่หน้างานอีกครั้ง' } };
}
