// components/activity/ScanAreaPicker.tsx
// Optional scan radius for a QR code, centred on this device's current position
'use client';

import { useState } from 'react';
import { Loader2, MapPin, Info } from 'lucide-react';
import { RADIUS_OPTIONS, radiusLabel, type Position } from '@/lib/geo';
import { getPosition } from '@/lib/scan-client';

export type ScanArea = { radiusM: number | null; center: Position | null }; // radiusM null = anywhere
export const NO_AREA: ScanArea = { radiusM: null, center: null };
// Ready to submit: no radius, or a radius with a centre
export const areaReady = (a: ScanArea) => a.radiusM == null || a.center != null;

export default function ScanAreaPicker({ value, onChange }: { value: ScanArea; onChange: (v: ScanArea) => void }) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const { radiusM, center } = value;

  const locate = async (r: number | null) => {
    console.log('[ScanAreaPicker][locate] START', { radiusM: r });
    setLocating(true);
    setError('');
    try {
      const pos = await getPosition();
      onChange({ radiusM: r, center: pos });
      console.log('[ScanAreaPicker][locate] END', { accuracy: pos.accuracy });
    } catch (e) {
      onChange({ radiusM: r, center: null });
      setError(e instanceof Error ? e.message : 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLocating(false);
    }
  };

  const choose = (v: string) => {
    const r = v ? Number(v) : null;
    setError('');
    onChange({ radiusM: r, center: r ? center : null });
    if (r && !center) locate(r);
  };

  return (
    <div>
      <label htmlFor="scan-radius" className="block text-sm font-medium text-gray-700 mb-2">
        รัศมีพื้นที่สแกน
      </label>
      <select
        id="scan-radius"
        value={radiusM ?? ''}
        onChange={(e) => choose(e.target.value)}
        className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
      >
        <option value="">ไม่กำหนดรัศมี (สแกนได้ทุกที่)</option>
        {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{radiusLabel(r)}</option>)}
      </select>
      {radiusM != null && (
        <div className="mt-2 text-sm rounded-xl border border-gray-200 p-3 space-y-2">
          {locating ? (
            <p className="flex items-center gap-2 text-gray-600"><Loader2 className="w-4 h-4 animate-spin" /> กำลังระบุตำแหน่งปัจจุบัน...</p>
          ) : center ? (
            <>
              <p className="flex items-start gap-2 text-gray-700">
                <MapPin className="w-4 h-4 mt-0.5 text-green-600 shrink-0" aria-hidden />
                <span>
                  จุดศูนย์กลาง: {center.lat.toFixed(5)}, {center.lng.toFixed(5)}
                  {center.accuracy != null && <> · คลาดเคลื่อนประมาณ {Math.round(center.accuracy)} ม.</>}
                </span>
              </p>
              {center.accuracy != null && center.accuracy > 100 && (
                <p className="text-amber-800 bg-amber-50 rounded-lg px-2 py-1">
                  ตำแหน่งยังไม่แม่นยำ แนะนำให้ใช้โทรศัพท์มือถือที่สถานที่จัดกิจกรรม หรือเลือกรัศมีที่กว้างขึ้น
                </p>
              )}
            </>
          ) : (
            <p className="text-red-700">{error || 'ยังไม่ได้ระบุตำแหน่ง'}</p>
          )}
          <button type="button" onClick={() => locate(radiusM)} disabled={locating} className="text-green-700 hover:underline disabled:opacity-50">
            ใช้ตำแหน่งปัจจุบันอีกครั้ง
          </button>
        </div>
      )}
      <details className="mt-2 text-xs text-gray-600">
        <summary className="cursor-pointer text-gray-700"><Info className="inline w-3.5 h-3.5 mr-1" aria-hidden />วิธีใช้รัศมีพื้นที่สแกน</summary>
        <ol className="list-decimal list-inside space-y-1 mt-2">
          <li>กำหนดขณะอยู่ที่สถานที่จัดกิจกรรม (แนะนำให้ใช้โทรศัพท์มือถือ เพราะระบุตำแหน่งได้แม่นยำกว่าคอมพิวเตอร์)</li>
          <li>เลือกรัศมี แล้วกด &quot;อนุญาต&quot; เมื่อเบราว์เซอร์ขอเข้าถึงตำแหน่ง ตำแหน่งนี้จะเป็นจุดศูนย์กลาง</li>
          <li>นักศึกษาต้องอยู่ภายในรัศมีและอนุญาตตำแหน่งตอนสแกน จึงจะได้รับชั่วโมง</li>
          <li>ในอาคาร GPS อาจคลาดเคลื่อน 20–100 ม. แนะนำรัศมีอย่างน้อย 300 ม.</li>
          <li>หากไม่ต้องการจำกัดพื้นที่ ให้เลือก &quot;ไม่กำหนดรัศมี&quot; (ค่าเริ่มต้น)</li>
        </ol>
        <p className="mt-1">รัศมีผูกกับ QR Code และกำหนดได้ตอนสร้าง QR Code เท่านั้น</p>
      </details>
    </div>
  );
}
