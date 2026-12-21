// app/employee/activities/components/CreateActivityDialog.tsx
'use client';

import { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import QrSettingsFields, { MaxUsesField, defaultQrSettings, qrSettingsBody, qrSettingsReady, type QrSettings } from './QrSettingsFields';

export type CreatedActivity = { id: string; name: string; group: 'CENTRAL' | 'FACULTY' | 'FREE'; hours: number };

interface CreateActivityDialogProps {
  open: boolean;
  onClose: () => void;
  onSuccess: (activity: CreatedActivity) => void; // the activity was saved together with its QR code
}

const activityTypes = [
  { value: 'CENTRAL', label: 'ส่วนกลาง' },
  { value: 'FACULTY', label: 'คณะ' },
  { value: 'FREE', label: 'เสรี' }
];

export default function CreateActivityDialog({ open, onClose, onSuccess }: CreateActivityDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [qr, setQr] = useState<QrSettings>(defaultQrSettings); // QR is created with the activity

  const close = () => {
    setQr(defaultQrSettings());
    setError('');
    onClose();
  };

  // แก้ handleSubmit
const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const formData = new FormData(e.currentTarget);
      
      // แปลง FormData เป็น JSON
      const body = {
        name: formData.get('name') as string,
        description: formData.get('description') as string || null,
        group: formData.get('type') as string,  // map type -> group
        hours: Number(formData.get('hours')),
        startDate: formData.get('date') as string || null,
        location: formData.get('location') as string || null,
        qr: qrSettingsBody(qr),
      };

      const response = await fetch('/api/activities', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'สร้างกิจกรรมไม่สำเร็จ');
      }

      console.log('[CreateActivityDialog][handleSubmit] END', { id: result.id, radiusM: qr.area.radiusM });
      onSuccess(result as CreatedActivity);
      setQr(defaultQrSettings());
    } catch (err) {
      console.error('[CreateActivityDialog][handleSubmit] ERROR', { err });
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการสร้างกิจกรรม');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">สร้างกิจกรรมใหม่</h2>
          <button
            onClick={close}
            aria-label="ปิด"
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              ชื่อกิจกรรม *
            </label>
            <input
              type="text"
              name="name"
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="กรอกชื่อกิจกรรม"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ประเภทกิจกรรม *
              </label>
              <select
                name="type"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">เลือกประเภท</option>
                {activityTypes.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                จำนวนชั่วโมง *
              </label>
              <input
                type="number"
                name="hours"
                required
                min="0"
                step="0.5"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                placeholder="0"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                วันที่จัดกิจกรรม *
              </label>
              <input
                type="date"
                name="date"
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                เวลา
              </label>
              <input
                type="time"
                name="time"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>
          </div>

          <MaxUsesField value={qr} onChange={setQr} />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              สถานที่
            </label>
            <input
              type="text"
              name="location"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="กรอกสถานที่จัดกิจกรรม"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              รายละเอียด
            </label>
            <textarea
              name="description"
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              placeholder="กรอกรายละเอียดกิจกรรม"
            />
          </div>

          <fieldset className="border-t border-gray-100 pt-4 space-y-3">
            <legend className="text-base font-semibold text-gray-900 pt-4">QR Code สำหรับสแกน</legend>
            <p className="text-xs text-gray-500">ระบบสร้าง QR Code ให้พร้อมกับกิจกรรม (จำนวนการสแกนสูงสุดตั้งไว้ด้านบน) แก้ไขภายหลังได้ที่ปุ่ม &quot;จัดการ QR&quot;</p>
            <QrSettingsFields value={qr} onChange={setQr} hideMaxUses />
          </fieldset>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={close}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={loading || !qrSettingsReady(qr)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              บันทึกกิจกรรมและสร้าง QR Code
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}