'use client';

import { useEffect, useMemo, useState } from 'react';
import { X, Loader2, CheckCircle2, Clock } from 'lucide-react';
import { getJson } from '@/app/(page)/admin/reports/ReportDrilldown';

type Group = 'CENTRAL' | 'FACULTY' | 'FREE';
interface Hours { group1: number; group2: number; group3: number }
interface Detail {
  student: { stdCode: string; title: string | null; name: string; faculty: string | null; program: string | null; levelGroup: string | null };
  hours: Hours & { total: number };
  required: Hours;
  passed: boolean;
  histories: { id: number; activityId: number; name: string; group: Group; hours: number; scannedAt: string }[];
}

// Activity groups in fixed categorical order (color follows the group, never its rank)
export const GROUPS: { key: keyof Hours; group: Group; label: string; color: string }[] = [
  { key: 'group1', group: 'CENTRAL', label: 'ส่วนกลาง', color: '#257de0' },
  { key: 'group2', group: 'FACULTY', label: 'คณะ', color: '#f47230' },
  { key: 'group3', group: 'FREE', label: 'เสรี', color: '#00b894' },
];
const GROUP_LABEL = Object.fromEntries(GROUPS.map((g) => [g.group, g.label])) as Record<Group, string>;
const fmtDate = (d: string) =>
  new Date(d).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'short' });

export default function StudentDetailDialog({ stdCode, onClose }: { stdCode: string; onClose: () => void }) {
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [group, setGroup] = useState<Group | 'ALL'>('ALL');

  useEffect(() => {
    console.log('[StudentDetailDialog][load] START', { stdCode });
    let cancelled = false;
    getJson(`/api/admin/reports/students/${encodeURIComponent(stdCode)}`)
      .then((d: Detail) => {
        if (cancelled) return;
        setData(d);
        console.log('[StudentDetailDialog][load] END', { stdCode, histories: d.histories.length });
      })
      .catch((e: Error) => {
        console.error('[StudentDetailDialog][load] ERROR', { error: e, stdCode });
        if (!cancelled) setError(e.message === 'ไม่พบข้อมูล' ? 'ไม่พบข้อมูลนักศึกษา' : e.message);
      });
    return () => { cancelled = true; };
  }, [stdCode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rows = useMemo(
    () => (data?.histories ?? []).filter((h) => group === 'ALL' || h.group === group),
    [data, group],
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-detail-title"
        className="bg-white rounded-xl shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 p-5 border-b">
          <div>
            <h2 id="student-detail-title" className="text-lg font-bold text-gray-900">
              {data ? `${data.student.title ?? ''}${data.student.name}` : 'ข้อมูลนักศึกษา'}
            </h2>
            <p className="text-sm text-gray-600">
              <span className="font-mono">{stdCode}</span>
              {data && ` · ${data.student.faculty ?? '-'} · ${data.student.program ?? '-'} · ${data.student.levelGroup === 'Q' ? 'เทียบโอน' : 'ภาคปกติ'}`}
            </p>
          </div>
          <button onClick={onClose} aria-label="ปิด" className="p-1 rounded hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {error && <p className="text-gray-600">{error}</p>}
          {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-green-600" />}
          {data && (
            <>
              <div className="flex flex-wrap items-center gap-3">
                {data.passed ? (
                  <span className="inline-flex items-center gap-1 text-green-800 bg-green-50 px-2.5 py-1 rounded-full text-sm"><CheckCircle2 className="w-4 h-4" /> ผ่านเกณฑ์</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full text-sm"><Clock className="w-4 h-4" /> ยังไม่ผ่านเกณฑ์</span>
                )}
                <span className="text-sm text-gray-700">ชั่วโมงสะสมรวม <b>{data.hours.total}</b> ชม. · เข้าร่วม <b>{data.histories.length}</b> กิจกรรม</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {GROUPS.map((g) => {
                  const have = data.hours[g.key];
                  const need = data.required[g.key];
                  const ratio = need ? Math.min(have / need, 1) : 1;
                  return (
                    <div key={g.key} className="border rounded-lg p-3">
                      <p className="text-sm text-gray-600 flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: g.color }} aria-hidden />{g.label}
                      </p>
                      <p className="text-xl font-bold text-gray-900">
                        {have} <span className="text-sm font-normal text-gray-500">/ {need} ชม.</span>
                      </p>
                      <div className="mt-2 h-2 rounded-full bg-gray-100" role="meter" aria-valuemin={0} aria-valuemax={need} aria-valuenow={have} aria-label={`${g.label} ${have} จาก ${need} ชั่วโมง`}>
                        <div className="h-2 rounded-full" style={{ width: `${ratio * 100}%`, background: g.color }} />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{have >= need ? 'ครบตามเกณฑ์' : `ขาดอีก ${need - have} ชม.`}</p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold text-gray-900 mr-2">ประวัติการเข้าร่วมกิจกรรม</h3>
                  {(['ALL', ...GROUPS.map((g) => g.group)] as const).map((g) => (
                    <button
                      key={g}
                      onClick={() => setGroup(g)}
                      aria-pressed={group === g}
                      className={`px-2.5 py-1 rounded-lg text-xs border ${group === g ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
                    >
                      {g === 'ALL' ? 'ทั้งหมด' : GROUP_LABEL[g]}
                    </button>
                  ))}
                </div>
                {rows.length === 0 ? (
                  <p className="text-gray-600 text-sm">ไม่พบข้อมูล</p>
                ) : (
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-gray-600 text-left">
                        <tr>
                          <th className="px-3 py-2">วันที่บันทึก</th>
                          <th className="px-3 py-2">กิจกรรม</th>
                          <th className="px-3 py-2">ประเภท</th>
                          <th className="px-3 py-2 text-right">ชม.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {rows.map((h) => (
                          <tr key={h.id}>
                            <td className="px-3 py-2 whitespace-nowrap text-gray-600">{fmtDate(h.scannedAt)}</td>
                            <td className="px-3 py-2">{h.name}</td>
                            <td className="px-3 py-2 whitespace-nowrap">{GROUP_LABEL[h.group]}</td>
                            <td className="px-3 py-2 text-right">{h.hours}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
