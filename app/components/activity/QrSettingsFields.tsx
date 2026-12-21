// QR settings form shared by "เพิ่มกิจกรรม" and "จัดการ QR": max scans, expiry, normal/protected mode
'use client';

import ScanAreaPicker, { NO_AREA, areaReady, type ScanArea } from './ScanAreaPicker';

export type QrSettings = { maxUses: number; expiredDate: string; expiredTime: string; area: ScanArea };

const localDate = (d: Date) => d.toLocaleDateString('sv-SE'); // YYYY-MM-DD in the browser's time zone
const localTime = (d: Date) => d.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });

export const defaultQrSettings = (): QrSettings => ({
  maxUses: 500,
  expiredDate: localDate(new Date(Date.now() + 7 * 86400000)),
  expiredTime: '23:59',
  area: NO_AREA,
});

// Form values from a saved QR (for editing)
export function qrSettingsFrom(qr: {
  maxUses: number; expiredAt: string | null; radiusM: number | null; rotateSec: number | null;
  centerLat: number | null; centerLng: number | null;
}): QrSettings {
  const exp = qr.expiredAt ? new Date(qr.expiredAt) : null;
  return {
    maxUses: qr.maxUses,
    expiredDate: exp ? localDate(exp) : '',
    expiredTime: exp ? localTime(exp) : '23:59',
    area: qr.radiusM && qr.centerLat != null && qr.centerLng != null
      ? { radiusM: qr.radiusM, center: { lat: qr.centerLat, lng: qr.centerLng }, rotateSec: qr.rotateSec }
      : NO_AREA,
  };
}

export const qrSettingsReady = (s: QrSettings) => Number.isInteger(s.maxUses) && s.maxUses >= 1 && areaReady(s.area);

// Request body for the API (validated again by lib/qr-settings.ts)
export function qrSettingsBody(s: QrSettings) {
  const { radiusM, center, rotateSec } = s.area;
  return {
    maxUses: s.maxUses,
    expiredAt: s.expiredDate ? new Date(`${s.expiredDate}T${s.expiredTime || '23:59'}:00`).toISOString() : null,
    ...(radiusM && center ? { radiusM, center, rotateSec } : {}),
  };
}

const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent';

// Max scans input: placed near the top of "สร้างกิจกรรมใหม่", inside the settings block in "จัดการ QR"
export function MaxUsesField({ value, onChange }: { value: QrSettings; onChange: (v: QrSettings) => void }) {
  return (
    <div>
      <label htmlFor="qr-max-uses" className="block text-sm font-medium text-gray-700 mb-2">จำนวนการสแกนสูงสุด (คน) *</label>
      <input id="qr-max-uses" type="number" min={1} max={100000} required value={value.maxUses || ''}
        onChange={(e) => onChange({ ...value, maxUses: Number(e.target.value) })} className={input} placeholder="เช่น 500" />
      <p className="text-xs text-gray-500 mt-1">เมื่อมีผู้สแกนครบจำนวนนี้ นักศึกษาจะสแกนเพิ่มไม่ได้</p>
    </div>
  );
}

export default function QrSettingsFields({ value, onChange, hideMaxUses = false }: {
  value: QrSettings; onChange: (v: QrSettings) => void; hideMaxUses?: boolean;
}) {
  return (
    <div className="space-y-4">
      {!hideMaxUses && <MaxUsesField value={value} onChange={onChange} />}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label htmlFor="qr-exp-date" className="block text-sm font-medium text-gray-700 mb-1">หมดอายุวันที่</label>
          <input id="qr-exp-date" type="date" value={value.expiredDate}
            onChange={(e) => onChange({ ...value, expiredDate: e.target.value })} className={input} />
        </div>
        <div>
          <label htmlFor="qr-exp-time" className="block text-sm font-medium text-gray-700 mb-1">เวลา</label>
          <input id="qr-exp-time" type="time" value={value.expiredTime} disabled={!value.expiredDate}
            onChange={(e) => onChange({ ...value, expiredTime: e.target.value })} className={`${input} disabled:bg-gray-50`} />
        </div>
      </div>
      <p className="text-xs text-gray-500 -mt-2">เว้นวันที่หมดอายุว่างไว้ได้ หากไม่ต้องการให้ QR Code หมดอายุ</p>
      <ScanAreaPicker value={value.area} onChange={(area) => onChange({ ...value, area })} />
    </div>
  );
}
