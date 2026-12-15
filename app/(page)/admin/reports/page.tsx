'use client';

import { useEffect, useState } from 'react';
import { Download, Search, Loader2, CheckCircle2, XCircle } from 'lucide-react';

interface FacultyRow { faculty: string; students: number; active: number; passed: number; avg_hours: number }
interface Summary { total: { students: number; active: number; passed: number }; byFaculty: FacultyRow[]; criteria: Record<'P' | 'Q', Hours> }
interface Hours { group1: number; group2: number; group3: number }
interface StudentReport {
  student: { stdCode: string; name: string; faculty: string | null; program: string | null };
  hours: Hours & { total: number };
  required: Hours;
  status: { allPassed: boolean };
  recentActivities: { id: number; name: string; groupName: string; hours: number; date: string }[];
}

const fmt = (n: number) => n.toLocaleString('th-TH');
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');
const GROUPS: [keyof Hours, string][] = [['group1', 'ส่วนกลาง'], ['group2', 'คณะ'], ['group3', 'เสรี']];

async function getJson(url: string) {
  console.log('[AdminReportsPage][getJson] START', { url });
  const res = await fetch(url);
  const data = await res.json();
  if (process.env.NODE_ENV === 'development') {
    console.group('[DEV] API Response');
    console.log('URL:', url);
    console.log('Response:', data);
    console.groupEnd();
  }
  if (!res.ok) {
    console.error('[AdminReportsPage][getJson] ERROR', { url, status: res.status });
    throw new Error(res.status === 404 ? 'ไม่พบข้อมูล' : 'กรุณาลองใหม่อีกครั้ง');
  }
  console.log('[AdminReportsPage][getJson] END', { url });
  return data;
}

export default function AdminReportsPage() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [summaryError, setSummaryError] = useState('');
  const [stdCode, setStdCode] = useState('');
  const [report, setReport] = useState<StudentReport | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    getJson('/api/admin/reports').then(setSummary).catch((e) => setSummaryError(e.message));
  }, []);

  const lookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = stdCode.trim();
    if (!code) return;
    setSearching(true);
    setLookupError('');
    setReport(null);
    try {
      setReport(await getJson(`/api/students/${encodeURIComponent(code)}/hours`));
    } catch (err: any) {
      setLookupError(err.message === 'ไม่พบข้อมูล' ? 'ไม่พบรหัสนักศึกษานี้' : err.message);
    } finally {
      setSearching(false);
    }
  };

  const csvHref = (faculty?: string) =>
    `/api/admin/reports?format=csv${faculty ? `&faculty=${encodeURIComponent(faculty)}` : ''}`;

  return (
    <div className="p-6 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">รายงาน</h1>
          {summary && (
            <p className="text-gray-600">
              เกณฑ์ (ส่วนกลาง/คณะ/เสรี): ภาคปกติ {Object.values(summary.criteria.P).join('/')} ชม. · เทียบโอน {Object.values(summary.criteria.Q).join('/')} ชม.
            </p>
          )}
        </div>
        <a href={csvHref()} className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700">
          <Download className="w-5 h-5" /> ดาวน์โหลดชั่วโมงนักศึกษาทั้งหมด (CSV)
        </a>
      </div>

      {/* Student lookup */}
      <section className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
        <h2 className="text-lg font-bold text-gray-900">ค้นหานักศึกษา</h2>
        <form onSubmit={lookup} className="flex gap-2 max-w-md">
          <input
            value={stdCode}
            onChange={(e) => setStdCode(e.target.value)}
            placeholder="รหัสนักศึกษา"
            aria-label="รหัสนักศึกษา"
            inputMode="numeric"
            className="flex-1 border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500"
          />
          <button type="submit" disabled={searching} className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50">
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} ค้นหา
          </button>
        </form>
        {lookupError && <p className="text-gray-600">{lookupError}</p>}
        {report && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 flex-wrap">
              <p className="font-semibold text-gray-900">{report.student.stdCode} {report.student.name || '-'}</p>
              <p className="text-gray-600">{report.student.faculty} {report.student.program && `· ${report.student.program}`}</p>
              {report.status.allPassed ? (
                <span className="flex items-center gap-1 text-green-700 bg-green-50 px-2 py-0.5 rounded-full text-sm"><CheckCircle2 className="w-4 h-4" /> ผ่านเกณฑ์</span>
              ) : (
                <span className="flex items-center gap-1 text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full text-sm"><XCircle className="w-4 h-4" /> ยังไม่ผ่านเกณฑ์</span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-xl">
              {GROUPS.map(([key, label]) => (
                <div key={key} className="border rounded-lg p-3">
                  <p className="text-sm text-gray-600">{label}</p>
                  <p className={`text-xl font-bold ${report.hours[key] >= report.required[key] ? 'text-green-700' : 'text-gray-900'}`}>
                    {report.hours[key]} <span className="text-sm font-normal text-gray-500">/ {report.required[key]}</span>
                  </p>
                </div>
              ))}
            </div>
            {report.recentActivities.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">กิจกรรมล่าสุด</p>
                <ul className="text-sm divide-y border rounded-lg">
                  {report.recentActivities.map((a, i) => (
                    <li key={`${a.id}-${i}`} className="px-3 py-2 flex justify-between gap-4">
                      <span>{a.name} <span className="text-gray-500">({a.groupName})</span></span>
                      <span className="text-gray-600 whitespace-nowrap">{a.hours} ชม. · {a.date}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Summary by faculty */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-gray-900">สรุปตามคณะ</h2>
        {summaryError && <p className="text-gray-600">{summaryError}</p>}
        {!summary && !summaryError && <Loader2 className="w-6 h-6 animate-spin text-green-600" />}
        {summary && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                ['นักศึกษาทั้งหมด', fmt(summary.total.students)],
                ['มีชั่วโมงกิจกรรม', `${fmt(summary.total.active)} (${pct(summary.total.active, summary.total.students)})`],
                ['ผ่านเกณฑ์', `${fmt(summary.total.passed)} (${pct(summary.total.passed, summary.total.students)})`],
              ].map(([label, value]) => (
                <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
                  <p className="text-sm text-gray-600">{label}</p>
                  <p className="text-2xl font-bold text-gray-900">{value}</p>
                </div>
              ))}
            </div>
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600 text-left">
                  <tr>
                    <th className="px-4 py-3">คณะ</th>
                    <th className="px-4 py-3 text-right">นักศึกษา</th>
                    <th className="px-4 py-3 text-right">มีชั่วโมง</th>
                    <th className="px-4 py-3 text-right">ผ่านเกณฑ์</th>
                    <th className="px-4 py-3 text-right">% ผ่าน</th>
                    <th className="px-4 py-3 text-right">ชม. เฉลี่ย</th>
                    <th className="px-4 py-3"><span className="sr-only">ดาวน์โหลด</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {summary.byFaculty.map((f) => (
                    <tr key={f.faculty} className="hover:bg-gray-50">
                      <td className="px-4 py-3">{f.faculty}</td>
                      <td className="px-4 py-3 text-right">{fmt(f.students)}</td>
                      <td className="px-4 py-3 text-right">{fmt(f.active)}</td>
                      <td className="px-4 py-3 text-right">{fmt(f.passed)}</td>
                      <td className="px-4 py-3 text-right">{pct(f.passed, f.students)}</td>
                      <td className="px-4 py-3 text-right">{fmt(f.avg_hours)}</td>
                      <td className="px-4 py-3 text-right">
                        <a href={csvHref(f.faculty)} className="inline-flex items-center gap-1 text-blue-700 hover:underline">
                          <Download className="w-4 h-4" /> CSV
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
