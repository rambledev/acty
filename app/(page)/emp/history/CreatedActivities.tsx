'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, QrCode, Users, Pencil, Trash2 } from 'lucide-react';
import ParticipantsDialog from '@/app/components/activity/ParticipantsDialog';
import ActivityDetailDialog from '@/app/components/activity/ActivityDetailDialog';

interface Item { id: string; name: string; type: string; hours: number; date: string; participants: number }

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric' });

export default function CreatedActivities({ items }: { items: Item[] }) {
  const [query, setQuery] = useState('');
  const [viewing, setViewing] = useState<Item | null>(null);
  const [detailOf, setDetailOf] = useState<Item | null>(null);
  const [deleted, setDeleted] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const router = useRouter();
  const q = query.trim().toLowerCase();
  const visible = items.filter((a) => !deleted.includes(a.id));
  const shown = q ? visible.filter((a) => a.name.toLowerCase().includes(q)) : visible;

  // Own activities only (the list is filtered by creator); the API enforces the same rule
  async function handleDelete(a: Item) {
    const warn = a.participants > 0 ? `กิจกรรมนี้มีผู้สแกนแล้ว ${a.participants} คน การลบจะหักชั่วโมงที่นักศึกษาได้รับจากกิจกรรมนี้ออกด้วย\n` : '';
    if (!confirm(`${warn}ต้องการลบกิจกรรม "${a.name}" ใช่หรือไม่? การลบไม่สามารถย้อนกลับได้`)) return;
    console.log('[CreatedActivities][handleDelete] START', { id: a.id });
    setBusyId(a.id);
    try {
      const res = await fetch(`/api/activities/${a.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ลบไม่สำเร็จ');
      setDeleted((d) => [...d, a.id]);
      router.refresh();
      console.log('[CreatedActivities][handleDelete] END', { id: a.id });
    } catch (err) {
      console.error('[CreatedActivities][handleDelete] ERROR', { error: err, id: a.id });
      alert(err instanceof Error ? err.message : 'ไม่สามารถลบได้ กรุณาลองใหม่อีกครั้ง');
    } finally { setBusyId(null); }
  }

  return (
    <div className="p-4 md:p-6">
      <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">ประวัติการสร้างกิจกรรม</h2>
            <p className="text-sm text-gray-600 mt-1">{visible.length.toLocaleString('th-TH')} กิจกรรม</p>
          </div>
          <div className="relative w-full sm:w-auto">
            <Search className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหากิจกรรม..."
              aria-label="ค้นหากิจกรรม"
              className="w-full sm:w-64 pl-10 pr-4 py-2 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
            />
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="text-gray-600">ไม่พบข้อมูล</p>
        ) : (
          <div className="overflow-x-auto -mx-6 px-6">
            <table className="w-full min-w-[640px]">
              <thead>
                <tr className="border-b border-gray-100 text-left text-sm font-semibold text-gray-700">
                  <th className="px-4 py-4">ชื่อกิจกรรม</th>
                  <th className="px-4 py-4">ประเภท</th>
                  <th className="px-4 py-4">ชั่วโมง</th>
                  <th className="px-4 py-4">วันที่</th>
                  <th className="px-4 py-4">ผู้เข้าร่วม</th>
                  <th className="px-4 py-4 text-center">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50">
                    <td className="px-4 py-4 text-sm font-medium">
                      <button onClick={() => setDetailOf(a)} className="text-left text-green-700 hover:underline" aria-label={`ดูรายละเอียดกิจกรรม ${a.name}`}>{a.name}</button>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`px-3 py-1 text-xs font-medium rounded-full ${
                        a.type === 'ส่วนกลาง' ? 'bg-green-100 text-green-700' : a.type === 'คณะ' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                      }`}>
                        {a.type}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-gray-700">{a.hours} ชม.</td>
                    <td className="px-4 py-4 text-sm text-gray-700">{fmtDate(a.date)}</td>
                    <td className="px-4 py-4 text-sm text-gray-700">{a.participants.toLocaleString('th-TH')} คน</td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2 justify-center">
                        <button onClick={() => setViewing(a)} className="p-2 text-green-700 hover:bg-green-50 rounded-lg" title="ดูรายชื่อผู้เข้าร่วม" aria-label={`ดูรายชื่อผู้เข้าร่วม ${a.name}`}>
                          <Users className="w-4 h-4" />
                        </button>
                        <Link href="/emp/activity" className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg" title="จัดการ QR Code" aria-label={`จัดการ QR Code ${a.name}`}>
                          <QrCode className="w-4 h-4" />
                        </Link>
                        <Link href={`/emp/activity/${a.id}/edit`} className="p-2 text-blue-700 hover:bg-blue-50 rounded-lg" title="แก้ไขกิจกรรม" aria-label={`แก้ไขกิจกรรม ${a.name}`}>
                          <Pencil className="w-4 h-4" />
                        </Link>
                        <button onClick={() => handleDelete(a)} disabled={busyId === a.id} className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50" title="ลบกิจกรรม" aria-label={`ลบกิจกรรม ${a.name}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailOf && <ActivityDetailDialog activityId={detailOf.id} onClose={() => setDetailOf(null)} onParticipants={() => { setViewing(detailOf); setDetailOf(null); }} />}
      {viewing && <ParticipantsDialog activityId={viewing.id} activityName={viewing.name} onClose={() => setViewing(null)} />}
    </div>
  );
}
