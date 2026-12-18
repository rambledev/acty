// components/activity/GenerateQRDialog.tsx
'use client';

import { useState } from 'react';
import { X, QrCode, Loader2, MapPin, Info } from 'lucide-react';
import { RADIUS_OPTIONS, radiusLabel, type Position } from '@/lib/geo';
import { getPosition } from '@/lib/scan-client';

interface Activity {
  id: string;
  name: string;
  group: 'CENTRAL' | 'FACULTY' | 'FREE';
  hours: number;
}

interface GenerateQRDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
  activity: Activity;
}

export default function GenerateQRDialog({
  open,
  onClose,
  onSuccess,
  activity,
}: GenerateQRDialogProps) {
  const [maxUses, setMaxUses] = useState<number>(50);
  const [expiredDate, setExpiredDate] = useState<string>('');
  const [expiredTime, setExpiredTime] = useState<string>('23:59');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [radiusM, setRadiusM] = useState<number | null>(null); // null = scan from anywhere (default)
  const [center, setCenter] = useState<Position | null>(null);
  const [locating, setLocating] = useState(false);

  // The scan area is centred on where this device is now
  const locate = async () => {
    console.log('[GenerateQRDialog][locate] START');
    setLocating(true);
    setError('');
    try {
      setCenter(await getPosition());
      console.log('[GenerateQRDialog][locate] END');
    } catch (e) {
      setCenter(null);
      setError(e instanceof Error ? e.message : 'ไม่สามารถระบุตำแหน่งได้ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setLocating(false);
    }
  };

  const chooseRadius = (value: string) => {
    const r = value ? Number(value) : null;
    setRadiusM(r);
    if (r && !center) locate();
  };

  const getDefaultDate = () => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date.toISOString().split('T')[0];
  };

  const handleGenerate = async () => {
    try {
      setLoading(true);
      setError('');

      const expiryDate = expiredDate || getDefaultDate();
      const expiredAt = new Date(`${expiryDate}T${expiredTime}:00`);

      const response = await fetch('/api/qr-codes/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activityId: activity.id,
          maxUses,
          expiredAt: expiredAt.toISOString(),
          ...(radiusM && center ? { radiusM, center } : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'สร้าง QR Code ไม่สำเร็จ');
      }

      onSuccess();
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้าง QR Code');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setMaxUses(50);
    setExpiredDate('');
    setExpiredTime('23:59');
    setError('');
    setRadiusM(null);
    setCenter(null);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
              <QrCode className="w-5 h-5 text-green-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">สร้าง QR Code</h2>
              <p className="text-sm text-gray-500">{activity.name}</p>
            </div>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-5">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
              {error}
            </div>
          )}

          {/* จำนวนผู้ scan */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              จำนวนผู้ scan สูงสุด
            </label>
            <input
              type="number"
              min="1"
              max="10000"
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1.5">
              QR Code นี้จะรองรับการ scan ได้สูงสุด {maxUses} คน
            </p>
          </div>

          {/* วันเวลาหมดอายุ */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              วันเวลาหมดอายุ
            </label>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="date"
                value={expiredDate || getDefaultDate()}
                onChange={(e) => setExpiredDate(e.target.value)}
                className="px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
              <input
                type="time"
                value={expiredTime}
                onChange={(e) => setExpiredTime(e.target.value)}
                className="px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Scan area (optional) */}
          <div>
            <label htmlFor="qr-radius" className="block text-sm font-medium text-gray-700 mb-2">
              รัศมีพื้นที่สแกน
            </label>
            <select
              id="qr-radius"
              value={radiusM ?? ''}
              onChange={(e) => chooseRadius(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            >
              <option value="">ไม่กำหนดรัศมี (สแกนได้ทุกที่)</option>
              {RADIUS_OPTIONS.map((r) => <option key={r} value={r}>{radiusLabel(r)}</option>)}
            </select>
            {radiusM && (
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
                        ตำแหน่งยังไม่แม่นยำ แนะนำให้สร้าง QR Code ด้วยโทรศัพท์มือถือที่สถานที่จัดกิจกรรม หรือเลือกรัศมีที่กว้างขึ้น
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-gray-600">ยังไม่ได้ระบุตำแหน่ง</p>
                )}
                <button type="button" onClick={locate} disabled={locating} className="text-green-700 hover:underline disabled:opacity-50">
                  ใช้ตำแหน่งปัจจุบันอีกครั้ง
                </button>
              </div>
            )}
            <details className="mt-2 text-xs text-gray-600">
              <summary className="cursor-pointer flex items-center gap-1 text-gray-700"><Info className="w-3.5 h-3.5" aria-hidden /> วิธีใช้รัศมีพื้นที่สแกน</summary>
              <ol className="list-decimal list-inside space-y-1 mt-2">
                <li>สร้าง QR Code ขณะอยู่ที่สถานที่จัดกิจกรรม (แนะนำให้ใช้โทรศัพท์มือถือ เพราะระบุตำแหน่งได้แม่นยำกว่าคอมพิวเตอร์)</li>
                <li>เลือกรัศมี แล้วกด &quot;อนุญาต&quot; เมื่อเบราว์เซอร์ขอเข้าถึงตำแหน่ง ตำแหน่งนี้จะเป็นจุดศูนย์กลาง</li>
                <li>นักศึกษาต้องอยู่ภายในรัศมีและอนุญาตตำแหน่งตอนสแกน จึงจะได้รับชั่วโมง</li>
                <li>ในอาคาร GPS อาจคลาดเคลื่อน 20–100 ม. แนะนำรัศมีอย่างน้อย 300 ม.</li>
                <li>หากไม่ต้องการจำกัดพื้นที่ ให้เลือก &quot;ไม่กำหนดรัศมี&quot; (ค่าเริ่มต้น)</li>
              </ol>
              <p className="mt-1">กำหนดรัศมีได้ตอนสร้าง QR Code เท่านั้น</p>
            </details>
          </div>

          {/* สรุป */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
            <h4 className="font-medium text-gray-700">สรุป</h4>
            <div className="flex justify-between">
              <span className="text-gray-500">กิจกรรม:</span>
              <span className="font-medium text-gray-900">{activity.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">ชั่วโมง:</span>
              <span className="font-medium text-gray-900">{activity.hours} ชม.</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">รองรับ:</span>
              <span className="font-medium text-gray-900">{maxUses} คน</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">พื้นที่สแกน:</span>
              <span className="font-medium text-gray-900">{radiusM ? `รัศมี ${radiusLabel(radiusM)}` : 'ไม่จำกัด'}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-3 p-5 border-t border-gray-100">
          <button
            onClick={handleClose}
            className="px-4 py-2.5 border border-gray-300 rounded-xl hover:bg-gray-50 transition-colors text-sm font-medium"
          >
            ยกเลิก
          </button>
          <button
            onClick={handleGenerate}
            disabled={loading || locating || (radiusM != null && !center)}
            className="flex items-center gap-2 bg-green-600 text-white px-5 py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50 transition-colors text-sm font-medium"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                กำลังสร้าง...
              </>
            ) : (
              <>
                <QrCode className="w-4 h-4" />
                สร้าง QR Code
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}