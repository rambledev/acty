'use client';

import { useEffect, useState } from 'react';
import { Download, Loader2, ChevronRight, Eye } from 'lucide-react';

type Status = 'all' | 'passed' | 'failed';
interface Hours { group1: number; group2: number; group3: number }
interface GroupRow { name: string; students: number; active: number; passed: number; avg_hours: number }
interface StudentRow {
  std_code: string; title: string | null; name: string; program: string;
  level_group: string | null; c: number; f: number; r: number; passed: boolean;
}
interface View { faculty?: string; program?: string; status?: Status }
interface Data {
  total?: { students: number; active: number; passed: number };
  groups?: GroupRow[];
  students?: StudentRow[];
  criteria: Record<'P' | 'Q', Hours>;
}

const fmt = (n: number) => n.toLocaleString('th-TH');
const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(1)}%` : '-');
const STATUS_LABEL: Record<Status, string> = { all: 'ทั้งหมด', passed: 'ผ่านเกณฑ์', failed: 'ไม่ผ่านเกณฑ์' };

export async function getJson(url: string) {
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

const query = (v: View, csv = false) => {
  const p = new URLSearchParams();
  if (csv) p.set('format', 'csv');
  if (v.faculty) p.set('faculty', v.faculty);
  if (v.program) p.set('program', v.program);
  if (v.status) p.set('status', v.status);
  return `/api/admin/reports?${p}`;
};

// Faculty -> program -> passed/failed student list
export default function ReportDrilldown({ onCriteria }: { onCriteria: (c: Data['criteria']) => void }) {
  const [view, setView] = useState<View>({});
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    console.log('[ReportDrilldown][load] START', view);
    let cancelled = false;
    setData(null);
    setError('');
    getJson(query(view))
      .then((d: Data) => {
        if (cancelled) return;
        setData(d);
        onCriteria(d.criteria);
        console.log('[ReportDrilldown][load] END', view);
      })
      .catch((e) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [view, onCriteria]);

  const crumbs: { label: string; to: View }[] = [{ label: 'ทุกคณะ', to: {} }];
  if (view.faculty) crumbs.push({ label: view.faculty, to: { faculty: view.faculty } });
  if (view.program) crumbs.push({ label: view.program, to: { faculty: view.faculty, program: view.program } });
  if (view.status) crumbs.push({ label: STATUS_LABEL[view.status], to: view });

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="ระดับรายงาน" className="flex flex-wrap items-center gap-1 text-lg font-bold text-gray-900">
          {crumbs.map((c, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="w-4 h-4 text-gray-400" />}
              {i < crumbs.length - 1 ? (
                <button onClick={() => setView(c.to)} className="text-green-700 hover:underline">{c.label}</button>
              ) : (
                <span>{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {view.faculty && (
          <a href={query(view, true)} className="inline-flex items-center gap-1 text-blue-700 hover:underline">
            <Download className="w-4 h-4" /> ดาวน์โหลดหน้านี้ (CSV)
          </a>
        )}
      </div>

      {error && <p className="text-gray-600">{error}</p>}
      {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-green-600" />}

      {data?.total && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            ['นักศึกษาทั้งหมด', fmt(data.total.students)],
            ['มีชั่วโมงกิจกรรม', `${fmt(data.total.active)} (${pct(data.total.active, data.total.students)})`],
            ['ผ่านเกณฑ์', `${fmt(data.total.passed)} (${pct(data.total.passed, data.total.students)})`],
          ].map(([label, value]) => (
            <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
              <p className="text-sm text-gray-600">{label}</p>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
            </div>
          ))}
        </div>
      )}

      {data?.groups && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left">
              <tr>
                <th className="px-4 py-3">{view.faculty ? 'สาขา' : 'คณะ'}</th>
                <th className="px-4 py-3 text-right">นักศึกษา</th>
                <th className="px-4 py-3 text-right">มีชั่วโมง</th>
                <th className="px-4 py-3 text-right">ผ่านเกณฑ์</th>
                <th className="px-4 py-3 text-right">ไม่ผ่านเกณฑ์</th>
                <th className="px-4 py-3 text-right">% ผ่าน</th>
                <th className="px-4 py-3 text-right">ชม. เฉลี่ย</th>
                <th className="px-4 py-3"><span className="sr-only">ดูรายชื่อ / ดาวน์โหลด</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.groups.map((g) => {
                const at: View = view.faculty ? { faculty: view.faculty, program: g.name } : { faculty: g.name };
                return (
                  <tr key={g.name} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {view.faculty ? g.name : (
                        <button onClick={() => setView(at)} className="text-left text-green-700 hover:underline">{g.name}</button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{fmt(g.students)}</td>
                    <td className="px-4 py-3 text-right">{fmt(g.active)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setView({ ...at, status: 'passed' })} className="text-green-700 hover:underline" aria-label={`ดูรายชื่อผู้ผ่านเกณฑ์ ${g.name}`}>
                        {fmt(g.passed)}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setView({ ...at, status: 'failed' })} className="text-amber-700 hover:underline" aria-label={`ดูรายชื่อผู้ไม่ผ่านเกณฑ์ ${g.name}`}>
                        {fmt(g.students - g.passed)}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">{pct(g.passed, g.students)}</td>
                    <td className="px-4 py-3 text-right">{fmt(g.avg_hours)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                      <button onClick={() => setView({ ...at, status: 'all' })} className="inline-flex items-center gap-1 text-green-700 hover:underline" aria-label={`ดูรายชื่อนักศึกษา ${g.name}`}>
                        <Eye className="w-4 h-4" /> ดู
                      </button>
                      <a href={query(at, true)} className="inline-flex items-center gap-1 text-blue-700 hover:underline" aria-label={`ดาวน์โหลด CSV ${g.name}`}>
                        <Download className="w-4 h-4" /> CSV
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data?.students && (
        <>
          <div className="flex items-center gap-2">
            {(['all', 'passed', 'failed'] as Status[]).map((s) => (
              <button
                key={s}
                onClick={() => setView({ ...view, status: s })}
                aria-pressed={view.status === s}
                className={`px-3 py-1.5 rounded-lg text-sm border ${view.status === s ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
            <span className="text-gray-600 text-sm">{fmt(data.students.length)} คน</span>
          </div>
          {data.students.length === 0 ? (
            <p className="text-gray-600">ไม่พบข้อมูล</p>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600 text-left">
                  <tr>
                    <th className="px-4 py-3">รหัสนักศึกษา</th>
                    <th className="px-4 py-3">ชื่อ-สกุล</th>
                    {!view.program && <th className="px-4 py-3">สาขา</th>}
                    <th className="px-4 py-3">กลุ่ม</th>
                    <th className="px-4 py-3 text-right">ส่วนกลาง</th>
                    <th className="px-4 py-3 text-right">คณะ</th>
                    <th className="px-4 py-3 text-right">เสรี</th>
                    <th className="px-4 py-3 text-right">รวม</th>
                    {view.status === 'all' && <th className="px-4 py-3">ผล</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.students.map((s) => {
                    const req = data.criteria[s.level_group === 'Q' ? 'Q' : 'P'];
                    const cell = (v: number, min: number) => (
                      <td className={`px-4 py-3 text-right ${v >= min ? 'text-green-700' : 'text-gray-900'}`}>{v}<span className="text-gray-400">/{min}</span></td>
                    );
                    return (
                      <tr key={s.std_code} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-mono">{s.std_code}</td>
                        <td className="px-4 py-3">{`${s.title ?? ''}${s.name}` || '-'}</td>
                        {!view.program && <td className="px-4 py-3">{s.program}</td>}
                        <td className="px-4 py-3">{s.level_group === 'Q' ? 'เทียบโอน' : 'ปกติ'}</td>
                        {cell(s.c, req.group1)}
                        {cell(s.f, req.group2)}
                        {cell(s.r, req.group3)}
                        <td className="px-4 py-3 text-right font-medium">{s.c + s.f + s.r}</td>
                        {view.status === 'all' && (
                          <td className={`px-4 py-3 ${s.passed ? 'text-green-700' : 'text-amber-700'}`}>{s.passed ? 'ผ่าน' : 'ไม่ผ่าน'}</td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
