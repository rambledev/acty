'use client';

import { useState } from 'react';
import ActivityDetailDialog from '@/app/components/activity/ActivityDetailDialog';

interface Item { id: number; activityId: number; name: string; type: string; hours: number; scannedAt: string }

const TYPES = ['ส่วนกลาง', 'คณะ', 'เสรี'];
const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function HistoryList({ items }: { items: Item[] }) {
  const [type, setType] = useState('');
  const [detailOf, setDetailOf] = useState<number | null>(null);
  const shown = type ? items.filter((a) => a.type === type) : items;
  const total = shown.reduce((sum, a) => sum + a.hours, 0);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">ประวัติการเข้าร่วมกิจกรรม</h2>
            <p className="text-sm text-gray-600 mt-1">{shown.length.toLocaleString('th-TH')} กิจกรรม · รวม {total.toLocaleString('th-TH')} ชั่วโมง</p>
          </div>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            aria-label="ประเภทกิจกรรม"
            className="w-full sm:w-auto px-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
          >
            <option value="">ทุกประเภท</option>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {shown.length === 0 ? (
          <p className="text-gray-600">ไม่พบข้อมูล</p>
        ) : (
          <div className="space-y-3">
            {shown.map((a) => (
              <div key={a.id} className="border border-gray-100 rounded-xl p-5 hover:shadow-md hover:border-gray-200 transition-all">
                <div className="flex flex-col sm:flex-row justify-between items-start gap-3 mb-3">
                  <div className="flex-1">
                    <button onClick={() => setDetailOf(a.activityId)} className="text-left font-semibold text-green-700 text-lg hover:underline" aria-label={`ดูรายละเอียดกิจกรรม ${a.name}`}>{a.name}</button>
                    <p className="text-sm text-gray-600 mt-1">สแกนเมื่อ {fmtTime(a.scannedAt)}</p>
                  </div>
                  <span className={`px-3 py-1 text-xs font-medium rounded-full whitespace-nowrap ${
                    a.type === 'ส่วนกลาง' ? 'bg-green-100 text-green-700' : a.type === 'คณะ' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                  }`}>
                    {a.type}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-green-700 font-semibold">+ {a.hours} ชั่วโมง</span>
                  <span className="text-green-700">✓ เข้าร่วม</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {detailOf && <ActivityDetailDialog hideQr activityId={detailOf} onClose={() => setDetailOf(null)} />}
    </div>
  );
}
