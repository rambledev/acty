// components/activity/ScanAreaPicker.tsx
// QR mode: normal (scan anywhere, fixed code) or protected (scan radius around this device + rotating code)
'use client';

import { useEffect, useState } from 'react';
import { Loader2, MapPin, Info, CheckCircle2 } from 'lucide-react';
import { RADIUS_OPTIONS, radiusLabel, type Position } from '@/lib/geo';
import { getPosition } from '@/lib/scan-client';
import OpenInChrome, { LocationHelp } from '@/app/components/OpenInChrome';

export const ROTATE_OPTIONS = [30, 60, 120] as const; // keep in step with lib/qr-token.ts (server-only)

// radiusM null = normal mode; protected mode sets radiusM, center and rotateSec
export type ScanArea = { radiusM: number | null; center: Position | null; rotateSec: number | null };
export const NO_AREA: ScanArea = { radiusM: null, center: null, rotateSec: null };
// Ready to submit: normal mode, or protected mode with a centre
export const areaReady = (a: ScanArea) => a.radiusM == null || a.center != null;

type PermState = 'granted' | 'prompt' | 'denied' | 'unknown';

// Browser's location permission for this site, kept live (the Permissions API is missing on some browsers)
function useLocationPermission(): [PermState, () => void] {
  const [state, setState] = useState<PermState>('unknown');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let status: PermissionStatus | undefined;
    const sync = () => status && setState(status.state as PermState);
    navigator.permissions?.query({ name: 'geolocation' }).then((s) => { status = s; sync(); s.onchange = sync; }).catch(() => {});
    return () => { if (status) status.onchange = null; };
  }, [version]);
  return [state, () => setVersion((v) => v + 1)];
}

export default function ScanAreaPicker({ value, onChange }: { value: ScanArea; onChange: (v: ScanArea) => void }) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const { radiusM, center, rotateSec } = value;
  const [perm, recheckPerm] = useLocationPermission();
  const [asking, setAsking] = useState(false);

  // Shows the browser's own "allow location" prompt; once denied the browser never asks again, so show the steps
  const allow = async () => {
    console.log('[ScanAreaPicker][allow] START', { perm });
    setAsking(true);
    setError('');
    try {
      const pos = await getPosition();
      if (radiusM != null) onChange({ ...value, center: pos });
      console.log('[ScanAreaPicker][allow] END', { accuracy: pos.accuracy });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setAsking(false);
      recheckPerm();
    }
  };

  const locate = async (r: number | null) => {
    console.log('[ScanAreaPicker][locate] START', { radiusM: r });
    setLocating(true);
    setError('');
    try {
      const pos = await getPosition();
      onChange({ ...value, radiusM: r, center: pos });
      console.log('[ScanAreaPicker][locate] END', { accuracy: pos.accuracy });
    } catch (e) {
      onChange({ ...value, radiusM: r, center: null });
      setError(e instanceof Error ? e.message : 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLocating(false);
    }
  };

  const choose = (v: string) => {
    const r = Number(v);
    setError('');
    onChange({ ...value, radiusM: r });
    if (!center) locate(r);
  };

  const setMode = (isProtected: boolean) => {
    setError('');
    if (!isProtected) return onChange(NO_AREA);
    onChange({ radiusM: 500, center: null, rotateSec: 30 });
    locate(500);
  };

  return (
    <div>
      <fieldset>
        <legend className="block text-sm font-medium text-gray-700 mb-2">รูปแบบ QR Code</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { on: false, title: 'แบบปกติ', desc: 'สแกนได้ทุกที่ ดาวน์โหลด/พิมพ์ได้' },
            { on: true, title: 'แบบป้องกัน', desc: 'จำกัดรัศมี + QR เปลี่ยนตามเวลา' },
          ].map((m) => (
            <label key={m.title} className={`cursor-pointer rounded-xl border p-3 text-sm ${(radiusM != null) === m.on ? 'border-green-600 bg-green-50' : 'border-gray-300'}`}>
              <input type="radio" name="qr-mode" className="sr-only" checked={(radiusM != null) === m.on} onChange={() => setMode(m.on)} />
              <span className="block font-medium text-gray-900">{m.title}</span>
              <span className="block text-xs text-gray-600">{m.desc}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-3 rounded-xl border border-gray-200 p-3 text-sm">
        {perm === 'granted' ? (
          <p className="flex items-center gap-2 text-green-800"><CheckCircle2 className="w-4 h-4" aria-hidden /> เว็บไซต์ได้รับอนุญาตให้เข้าถึงตำแหน่งแล้ว</p>
        ) : perm === 'denied' ? (
          <div className="space-y-2">
            <p className="text-red-700">เบราว์เซอร์ปิดกั้นการเข้าถึงตำแหน่งของเว็บไซต์นี้ ต้องเปิดในการตั้งค่าของเบราว์เซอร์ตามขั้นตอนด้านล่าง แล้วรีเฟรชหน้า</p>
            <LocationHelp />
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={allow} disabled={asking}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50 font-medium">
              {asking ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <MapPin className="w-4 h-4" aria-hidden />}
              อนุญาตให้เว็บไซต์เข้าถึงตำแหน่ง
            </button>
            <span className="text-gray-600">กด &quot;อนุญาต&quot; เมื่อเบราว์เซอร์ถาม (ใช้เฉพาะ QR แบบป้องกัน)</span>
          </div>
        )}
      </div>
      {radiusM != null && (
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div>
            <label htmlFor="scan-radius" className="block text-xs font-medium text-gray-700 mb-1">รัศมีพื้นที่สแกน</label>
            <select
              id="scan-radius"
              value={radiusM}
              onChange={(e) => choose(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            >
              {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{radiusLabel(r)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="rotate-sec" className="block text-xs font-medium text-gray-700 mb-1">เปลี่ยน QR Code ทุก</label>
            <select
              id="rotate-sec"
              value={rotateSec ?? 30}
              onChange={(e) => onChange({ ...value, rotateSec: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            >
              {ROTATE_OPTIONS.map((s) => <option key={s} value={s}>{s >= 60 ? `${s / 60} นาที` : `${s} วินาที`}</option>)}
            </select>
          </div>
        </div>
      )}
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
            <>
              <p className="text-red-700">{error || 'ยังไม่ได้ระบุตำแหน่ง'}</p>
              {error && <><LocationHelp /><OpenInChrome /></>}
            </>
          )}
          <button type="button" onClick={() => locate(radiusM)} disabled={locating} className="text-green-700 hover:underline disabled:opacity-50">
            ใช้ตำแหน่งปัจจุบันอีกครั้ง
          </button>
        </div>
      )}
      <details className="mt-2 text-xs text-gray-600">
        <summary className="cursor-pointer text-gray-700"><Info className="inline w-3.5 h-3.5 mr-1" aria-hidden />แบบปกติกับแบบป้องกันต่างกันอย่างไร</summary>
        <ul className="list-disc list-inside space-y-1 mt-2">
          <li><b>แบบปกติ</b> (ค่าเริ่มต้น): QR Code คงที่ สแกนได้ทุกที่ ดาวน์โหลดหรือพิมพ์ติดไว้ได้</li>
          <li><b>แบบป้องกัน</b>: กันนักศึกษาถ่ายรูป QR ส่งให้เพื่อนที่ไม่ได้มา โดยนักศึกษาต้องอยู่ในรัศมีที่กำหนด และ QR Code เปลี่ยนใหม่ตามเวลาที่เลือก รูปที่ถ่ายไว้จะใช้ไม่ได้หลังผ่านไปประมาณ 1–2 รอบ</li>
        </ul>
        <ol className="list-decimal list-inside space-y-1 mt-2">
          <li>แบบป้องกันให้กำหนดขณะอยู่ที่สถานที่จัดกิจกรรม (แนะนำโทรศัพท์มือถือ ระบุตำแหน่งได้แม่นกว่าคอมพิวเตอร์) แล้วกด &quot;อนุญาต&quot; เมื่อเบราว์เซอร์ขอตำแหน่ง ตำแหน่งนี้จะเป็นจุดศูนย์กลาง</li>
          <li>ที่หน้างานกด &quot;ดู QR&quot; แล้ว &quot;แสดง QR Code เต็มจอ&quot; ค้างไว้ให้นักศึกษาสแกน QR จะเปลี่ยนเองอัตโนมัติ ดาวน์โหลดหรือพิมพ์ไม่ได้</li>
          <li>นักศึกษาต้องอนุญาตตำแหน่งตอนสแกน ในอาคาร GPS อาจคลาดเคลื่อน 20–100 ม. แนะนำรัศมีอย่างน้อย 300 ม.</li>
        </ol>
        <p className="mt-1">เปลี่ยนรูปแบบภายหลังได้ที่ปุ่ม &quot;จัดการ QR&quot; (QR Code เดิมที่พิมพ์ไว้จะใช้ไม่ได้หากเปลี่ยนเป็นแบบป้องกัน)</p>
      </details>
    </div>
  );
}
