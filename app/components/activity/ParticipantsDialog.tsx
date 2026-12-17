// components/activity/ParticipantsDialog.tsx
'use client';

import { useEffect, useState } from 'react';
import { X, Loader2, Search } from 'lucide-react';

interface Participant {
  id: number;
  scannedAt: string;
  hoursEarned: number;
  stdCode: string;
  title: string | null;
  name: string;
  faculty: string | null;
  program: string | null;
}

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

// filter: extra query string (faculty/program) for report views; onStudent makes the student code clickable
export default function ParticipantsDialog({ activityId, activityName, onClose, filter = '', onStudent }: {
  activityId: string; activityName: string; onClose: () => void; filter?: string; onStudent?: (stdCode: string) => void;
}) {
  const [participants, setParticipants] = useState<Participant[] | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const url = `/api/activities/${activityId}/participants${filter && `?${filter}`}`;
    console.log('[ParticipantsDialog][load] START', { activityId });
    fetch(url)
      .then(async (res) => {
        const data = await res.json();
        if (process.env.NODE_ENV === 'development') {
          console.group('[DEV] API Response');
          console.log('URL:', url);
          console.log('Response:', data);
          console.groupEnd();
        }
        if (!res.ok) throw new Error(data.error || 'ไม่สามารถโหลดรายชื่อได้ กรุณาลองใหม่อีกครั้ง');
        setParticipants(data.participants);
        console.log('[ParticipantsDialog][load] END', { count: data.participants.length });
      })
      .catch((err) => {
        console.error('[ParticipantsDialog][load] ERROR', { err, activityId });
        setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายชื่อได้ กรุณาลองใหม่อีกครั้ง');
      });
  }, [activityId, filter]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const q = query.trim().toLowerCase();
  const shown = participants?.filter((p) => !q || p.stdCode.includes(q) || `${p.title ?? ''}${p.name}`.toLowerCase().includes(q));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="participants-title"
        className="w-full max-w-4xl max-h-[90vh] bg-white rounded-2xl shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 p-5 border-b">
          <div>
            <h2 id="participants-title" className="text-lg font-bold text-gray-900">รายชื่อผู้เข้าร่วมกิจกรรม</h2>
            <p className="text-sm text-gray-600">{activityName}{participants && ` · ${participants.length.toLocaleString('th-TH')} รายการ`}</p>
          </div>
          <button onClick={onClose} aria-label="ปิด" className="p-2 rounded-lg hover:bg-gray-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        {participants && participants.length > 0 && (
          <div className="px-5 pt-4">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ค้นหารหัสหรือชื่อนักศึกษา"
                aria-label="ค้นหารหัสหรือชื่อนักศึกษา"
                className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>
        )}

        <div className="p-5 overflow-auto">
          {error && <p className="text-gray-600">{error}</p>}
          {!participants && !error && <Loader2 className="w-6 h-6 animate-spin text-green-600" />}
          {shown && shown.length === 0 && <p className="text-gray-600">ไม่พบข้อมูล</p>}
          {shown && shown.length > 0 && (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600 text-left sticky top-0">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">รหัสนักศึกษา</th>
                  <th className="px-3 py-2">ชื่อ-สกุล</th>
                  <th className="px-3 py-2">คณะ / สาขา</th>
                  <th className="px-3 py-2">เวลาที่สแกน</th>
                  <th className="px-3 py-2 text-right">ชม.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {shown.map((p, i) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-3 py-2 text-gray-500">{i + 1}</td>
                    <td className="px-3 py-2 font-mono">
                      {onStudent ? (
                        <button onClick={() => onStudent(p.stdCode)} className="text-green-700 hover:underline">{p.stdCode}</button>
                      ) : p.stdCode}
                    </td>
                    <td className="px-3 py-2">{`${p.title ?? ''}${p.name}` || '-'}</td>
                    <td className="px-3 py-2 text-gray-600">{[p.faculty, p.program].filter(Boolean).join(' / ') || '-'}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtTime(p.scannedAt)}</td>
                    <td className="px-3 py-2 text-right">{p.hoursEarned}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
