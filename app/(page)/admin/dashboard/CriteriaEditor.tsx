'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Pencil } from 'lucide-react';
import type { RequiredByLevel } from '@/lib/requirements';

const LEVELS = [['P', 'ภาคปกติ'], ['Q', 'เทียบโอน']] as const;
const GROUPS = [['group1', 'ส่วนกลาง'], ['group2', 'คณะ'], ['group3', 'เสรี']] as const;

export default function CriteriaEditor({ criteria, readOnly = false }: { criteria: RequiredByLevel; readOnly?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body = Object.fromEntries(
      LEVELS.map(([level]) => [level, Object.fromEntries(GROUPS.map(([g]) => [g, Number(f.get(`${level}.${g}`))]))]),
    );
    console.log('[CriteriaEditor][submit] START', body);
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/admin/criteria', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (process.env.NODE_ENV === 'development') {
        console.group('[DEV] API Response');
        console.log('URL:', '/api/admin/criteria');
        console.log('Response:', data);
        console.groupEnd();
      }
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      console.log('[CriteriaEditor][submit] END', data);
      setEditing(false);
      router.refresh(); // dashboard is server-rendered: reload criteria
    } catch (err: any) {
      console.error('[CriteriaEditor][submit] ERROR', { err, body });
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-gray-900">เกณฑ์การผ่านกิจกรรม</h2>
          <p className="text-sm text-gray-500">จำนวนชั่วโมงขั้นต่ำที่ต้องสะสมในแต่ละประเภท</p>
        </div>
        {!editing && !readOnly && (
          <button onClick={() => setEditing(true)} className="flex items-center gap-2 px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 text-sm">
            <Pencil className="w-4 h-4" /> แก้ไขเกณฑ์
          </button>
        )}
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-gray-600 text-left border-b">
              <tr>
                <th className="py-2 pr-4">กลุ่มนักศึกษา</th>
                {GROUPS.map(([g, label]) => <th key={g} className="py-2 px-2 text-right">{label} (ชม.)</th>)}
                <th className="py-2 pl-2 text-right">รวม</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {LEVELS.map(([level, label]) => (
                <tr key={level}>
                  <td className="py-3 pr-4 font-medium text-gray-800">{label}</td>
                  {GROUPS.map(([g, gLabel]) => (
                    <td key={g} className="py-3 px-2 text-right">
                      {editing ? (
                        <input
                          name={`${level}.${g}`}
                          type="number"
                          min={0}
                          max={1000}
                          step={1}
                          required
                          defaultValue={criteria[level][g]}
                          aria-label={`${label} ${gLabel}`}
                          className="w-24 border border-gray-300 rounded-lg px-2 py-1 text-right focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                      ) : (
                        <span className="text-lg font-semibold text-gray-900">{criteria[level][g]}</span>
                      )}
                    </td>
                  ))}
                  <td className="py-3 pl-2 text-right text-gray-600">
                    {criteria[level].group1 + criteria[level].group2 + criteria[level].group3}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {editing && (
          <div className="flex justify-end gap-3 mt-4">
            <button type="button" onClick={() => { setEditing(false); setError(''); }} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200">
              ยกเลิก
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
              {saving ? 'กำลังบันทึก...' : 'บันทึกเกณฑ์'}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
