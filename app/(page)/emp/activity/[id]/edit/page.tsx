'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft } from 'lucide-react';

interface ActivityForm {
  name: string;
  description: string | null;
  group: 'CENTRAL' | 'FACULTY' | 'FREE';
  hours: number;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  organizer: string | null;
  status: 'ACTIVE' | 'INACTIVE' | 'CANCELLED';
}

const toDateInput = (d: string | null) => (d ? d.slice(0, 10) : '');
const field = 'w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500';

export default function EditActivityPage() {
  const { id } = useParams<{ id: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const backHref = pathname.replace(/\/[^/]+\/edit$/, ''); // /emp/activity or /admin/activity
  const [activity, setActivity] = useState<ActivityForm | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    console.log('[EditActivityPage][load] START', { id });
    fetch(`/api/activities/${id}`)
      .then(async (res) => {
        const data = await res.json();
        if (process.env.NODE_ENV === 'development') {
          console.group('[DEV] API Response');
          console.log('URL:', `/api/activities/${id}`);
          console.log('Response:', data);
          console.groupEnd();
        }
        if (!res.ok) throw new Error('ไม่พบข้อมูลกิจกรรม');
        setActivity(data);
        console.log('[EditActivityPage][load] END', { id });
      })
      .catch((err) => {
        console.error('[EditActivityPage][load] ERROR', { err, id });
        setError('ไม่พบข้อมูลกิจกรรม');
      });
  }, [id]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = {
      name: f.get('name'),
      description: f.get('description'),
      group: f.get('group'),
      hours: Number(f.get('hours')),
      startDate: f.get('startDate') || null,
      endDate: f.get('endDate') || null,
      location: f.get('location'),
      organizer: f.get('organizer'),
      status: f.get('status'),
    };
    console.log('[EditActivityPage][submit] START', { id, body });
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/activities/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      console.log('[EditActivityPage][submit] END', { id });
      router.push(backHref);
      router.refresh();
    } catch (err: any) {
      console.error('[EditActivityPage][submit] ERROR', { err, id });
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (!activity) {
    return (
      <div className="p-6">
        {error ? <p className="text-gray-600">{error}</p> : <Loader2 className="w-6 h-6 animate-spin text-green-600" />}
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl space-y-6">
      <button onClick={() => router.push(backHref)} className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
        <ArrowLeft className="w-4 h-4" /> กลับ
      </button>
      <h1 className="text-2xl font-bold text-gray-900">แก้ไขกิจกรรม</h1>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}

        <label className="block">
          <span className="text-sm font-medium text-gray-700">ชื่อกิจกรรม *</span>
          <input name="name" required defaultValue={activity.name} className={field} />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">ประเภท</span>
            <select name="group" defaultValue={activity.group} className={field}>
              <option value="CENTRAL">ส่วนกลาง</option>
              <option value="FACULTY">คณะ</option>
              <option value="FREE">เสรี</option>
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">ชั่วโมง *</span>
            <input name="hours" type="number" min={1} required defaultValue={activity.hours} className={field} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">สถานะ</span>
            <select name="status" defaultValue={activity.status} className={field}>
              <option value="ACTIVE">เปิด</option>
              <option value="INACTIVE">ปิด</option>
              <option value="CANCELLED">ยกเลิก</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-sm font-medium text-gray-700">วันที่เริ่ม</span>
            <input name="startDate" type="date" defaultValue={toDateInput(activity.startDate)} className={field} />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-gray-700">วันที่สิ้นสุด</span>
            <input name="endDate" type="date" defaultValue={toDateInput(activity.endDate)} className={field} />
          </label>
        </div>

        <label className="block">
          <span className="text-sm font-medium text-gray-700">สถานที่</span>
          <input name="location" defaultValue={activity.location ?? ''} className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">ผู้จัด / หน่วยงาน</span>
          <input name="organizer" defaultValue={activity.organizer ?? ''} className={field} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">รายละเอียด</span>
          <textarea name="description" rows={4} defaultValue={activity.description ?? ''} className={field} />
        </label>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => router.push(backHref)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200">
            ยกเลิก
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
            {saving ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
        </div>
      </form>
    </div>
  );
}
