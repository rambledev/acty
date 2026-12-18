'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Download, Loader2, Search, Users, Activity, CheckCircle2, Clock, CircleDashed } from 'lucide-react';
import { getJson } from '@/app/(page)/admin/reports/ReportDrilldown';
import StudentDetailDialog, { GROUPS } from '@/app/components/reports/StudentDetailDialog';
import ParticipantsDialog from '@/app/components/activity/ParticipantsDialog';
import ActivityDetailDialog from '@/app/components/activity/ActivityDetailDialog';

interface Hours { group1: number; group2: number; group3: number }
interface Overview {
  scope: string | null;
  criteria: Record<'P' | 'Q', Hours>;
  kpi: {
    students: number; active: number; passed: number; central: number; faculty: number; free: number;
    avg_total: number; activities: number; scans: number;
  };
  breakdown: { name: string; students: number; active: number; passed: number; avg_hours: number }[];
  monthly: { month: string; scans: number; students: number }[];
  activities: { id: number; name: string; group: 'CENTRAL' | 'FACULTY' | 'FREE'; start: string | null; participants: number }[];
}
interface StudentRow {
  std_code: string; title: string | null; name: string; level_group: string | null;
  c: number; f: number; r: number; passed: boolean;
}
type Status = 'all' | 'passed' | 'failed';

const SERIES = '#257de0'; // single-series charts: one hue
// Reserved status colors, always shown with an icon and a label
const STATUS = [
  { key: 'passed', label: 'ผ่านเกณฑ์', color: '#15803d', Icon: CheckCircle2 },
  { key: 'progress', label: 'กำลังสะสม', color: '#d97706', Icon: Clock },
  { key: 'none', label: 'ยังไม่มีชั่วโมง', color: '#9ca3af', Icon: CircleDashed },
] as const;
const GROUP_LABEL = { CENTRAL: 'ส่วนกลาง', FACULTY: 'คณะ', FREE: 'เสรี' };
const STATUS_LABEL: Record<Status, string> = { all: 'ทั้งหมด', passed: 'ผ่านเกณฑ์', failed: 'ไม่ผ่านเกณฑ์' };

const fmt = (n: number) => n.toLocaleString('th-TH');
const pct = (a: number, b: number) => (b ? (a / b) * 100 : 0);
const pctText = (a: number, b: number) => `${pct(a, b).toFixed(1)}%`;

// The last 12 months in Bangkok time, oldest first, as YYYY-MM
function last12Months() {
  const [y, m] = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }).split('-').map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 12 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  });
}
const monthLabel = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('th-TH', { month: 'short', year: '2-digit', timeZone: 'UTC' });

function Card({ title, sub, children, className = '' }: { title: string; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-xl border border-gray-200 p-5 ${className}`}>
      <h2 className="font-semibold text-gray-900">{title}</h2>
      {sub && <p className="text-xs text-gray-500 mb-3">{sub}</p>}
      <div className={sub ? '' : 'mt-3'}>{children}</div>
    </section>
  );
}

export default function ExecDashboard({ scopeFaculty }: { scopeFaculty: string | null }) {
  const [faculty, setFaculty] = useState<string | null>(scopeFaculty);
  const [program, setProgram] = useState<string | null>(null);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [students, setStudents] = useState<StudentRow[] | null>(null);
  const [query, setQuery] = useState('');
  const [lookup, setLookup] = useState('');
  const [openStudent, setOpenStudent] = useState<string | null>(null);
  const [hoverMonth, setHoverMonth] = useState<number | null>(null);
  const [activityQuery, setActivityQuery] = useState('');
  const [openActivity, setOpenActivity] = useState<{ id: number; name: string } | null>(null);
  const [detailOf, setDetailOf] = useState<{ id: number; name: string } | null>(null);

  const params = useMemo(() => {
    const p = new URLSearchParams();
    if (faculty) p.set('faculty', faculty);
    if (program) p.set('program', program);
    return p;
  }, [faculty, program]);

  useEffect(() => {
    console.log('[ExecDashboard][loadOverview] START', { faculty, program });
    let cancelled = false;
    setData(null);
    setError('');
    getJson(`/api/admin/reports/overview?${params}`)
      .then((d: Overview) => {
        if (cancelled) return;
        setData(d);
        console.log('[ExecDashboard][loadOverview] END', d.kpi);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [params, faculty, program]);

  // Student list only at program level (a faculty can have >10,000 students)
  useEffect(() => {
    if (!program) { setStudents(null); return; }
    console.log('[ExecDashboard][loadStudents] START', { faculty, program, status });
    let cancelled = false;
    setStudents(null);
    getJson(`/api/admin/reports?${params}&status=${status}`)
      .then((d: { students: StudentRow[] }) => {
        if (cancelled) return;
        setStudents(d.students);
        console.log('[ExecDashboard][loadStudents] END', { count: d.students.length });
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [params, faculty, program, status]);

  const drill = (name: string) => {
    console.log('[ExecDashboard][drill]', { faculty, name });
    if (faculty) setProgram(name);
    else setFaculty(name);
    setStatus('all');
    setQuery('');
  };

  const crumbs: { label: string; go: () => void }[] = [];
  if (!scopeFaculty) crumbs.push({ label: 'มหาวิทยาลัย', go: () => { setFaculty(null); setProgram(null); } });
  if (faculty) crumbs.push({ label: faculty.startsWith('(') ? faculty : `คณะ${faculty}`, go: () => setProgram(null) });
  if (program) crumbs.push({ label: program, go: () => {} });

  const months = useMemo(() => {
    const byMonth = new Map((data?.monthly ?? []).map((m) => [m.month, m]));
    return last12Months().map((m) => ({ month: m, scans: byMonth.get(m)?.scans ?? 0, students: byMonth.get(m)?.students ?? 0 }));
  }, [data]);
  const maxScans = Math.max(1, ...months.map((m) => m.scans));

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (students ?? []).filter((s) => !q || s.std_code.includes(q) || `${s.title ?? ''}${s.name}`.toLowerCase().includes(q));
  }, [students, query]);

  const top = (data?.activities ?? []).slice(0, 10);
  const shownActivities = useMemo(() => {
    const q = activityQuery.trim().toLowerCase();
    return (data?.activities ?? []).filter((a) => !q || a.name.toLowerCase().includes(q));
  }, [data, activityQuery]);

  const k = data?.kpi;
  const statusCounts = k ? { passed: k.passed, progress: k.active - k.passed, none: k.students - k.active } : null;
  const P = data?.criteria.P;
  const csvHref = `/api/admin/reports?format=csv&${params}`;

  return (
    <div className="p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-gray-500">{scopeFaculty ? 'ผู้บริหารระดับคณะ' : 'ผู้บริหารระดับมหาวิทยาลัย'}</p>
          <h1 className="text-2xl font-bold text-gray-900">ภาพรวมกิจกรรมและชั่วโมงสะสมของนักศึกษา</h1>
          <nav aria-label="ระดับข้อมูล" className="flex flex-wrap items-center gap-1 mt-2 text-sm">
            {crumbs.map((c, i) => (
              <span key={c.label} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="w-4 h-4 text-gray-400" aria-hidden />}
                {i < crumbs.length - 1 ? (
                  <button onClick={c.go} className="text-green-700 hover:underline">{c.label}</button>
                ) : (
                  <span className="font-semibold text-gray-900">{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        </div>
        <div className="flex flex-wrap gap-2">
          <form
            onSubmit={(e) => { e.preventDefault(); if (lookup.trim()) setOpenStudent(lookup.trim()); }}
            className="flex gap-2"
          >
            <input
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
              placeholder="รหัสนักศึกษา"
              aria-label="ค้นหานักศึกษารายบุคคลด้วยรหัส"
              inputMode="numeric"
              className="w-40 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <button type="submit" className="inline-flex items-center gap-1 bg-green-600 text-white px-3 py-2 rounded-lg text-sm hover:bg-green-700">
              <Search className="w-4 h-4" /> ดูรายบุคคล
            </button>
          </form>
          <a href={csvHref} className="inline-flex items-center gap-1 border border-gray-300 bg-white text-gray-700 px-3 py-2 rounded-lg text-sm hover:bg-gray-50">
            <Download className="w-4 h-4" /> CSV
          </a>
        </div>
      </div>

      {error && <p className="text-gray-600">{error}</p>}
      {!data && !error && <Loader2 className="w-6 h-6 animate-spin text-green-600" />}

      {data && k && statusCounts && P && (
        <>
          {/* KPI tiles */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: 'นักศึกษา', value: fmt(k.students), sub: 'คน' },
              { label: 'มีชั่วโมงกิจกรรม', value: pctText(k.active, k.students), sub: `${fmt(k.active)} คน` },
              { label: 'ผ่านเกณฑ์', value: pctText(k.passed, k.students), sub: `${fmt(k.passed)} คน` },
              { label: 'ชั่วโมงเฉลี่ยต่อคน', value: fmt(k.avg_total), sub: `เกณฑ์ภาคปกติ ${P.group1 + P.group2 + P.group3} ชม.` },
              { label: 'การเข้าร่วมกิจกรรม', value: fmt(k.scans), sub: 'ครั้ง' },
              { label: 'กิจกรรมที่มีผู้เข้าร่วม', value: fmt(k.activities), sub: 'กิจกรรม' },
            ].map((t) => (
              <div key={t.label} className="bg-white rounded-xl border border-gray-200 p-4">
                <p className="text-xs text-gray-500">{t.label}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{t.value}</p>
                <p className="text-xs text-gray-500">{t.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Accumulation status: one 100% bar, labelled segments */}
            <Card title="สถานะการสะสมชั่วโมง" sub={`ทั้งหมด ${fmt(k.students)} คน`}>
              <div className="flex h-6 rounded-md overflow-hidden gap-0.5" role="img" aria-label={STATUS.map((s) => `${s.label} ${fmt(statusCounts[s.key])} คน`).join(', ')}>
                {STATUS.map((s) => statusCounts[s.key] > 0 && (
                  <div key={s.key} style={{ width: `${pct(statusCounts[s.key], k.students)}%`, background: s.color }} title={`${s.label}: ${fmt(statusCounts[s.key])} คน`} />
                ))}
              </div>
              <ul className="mt-4 space-y-2">
                {STATUS.map(({ key, label, color, Icon }) => (
                  <li key={key} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-gray-700">
                      <Icon className="w-4 h-4" style={{ color }} aria-hidden /> {label}
                    </span>
                    <span className="text-gray-900"><b>{fmt(statusCounts[key])}</b> คน <span className="text-gray-500">({pctText(statusCounts[key], k.students)})</span></span>
                  </li>
                ))}
              </ul>
            </Card>

            {/* Average hours per student by group vs the regular criteria */}
            <Card title="ชั่วโมงเฉลี่ยต่อคน แยกประเภทกิจกรรม" sub="เส้นตั้งคือเกณฑ์ภาคปกติ">
              <ul className="space-y-4">
                {GROUPS.map((g) => {
                  const total = k[({ group1: 'central', group2: 'faculty', group3: 'free' } as const)[g.key]];
                  const avg = k.students ? total / k.students : 0;
                  const need = P[g.key];
                  const scale = Math.max(need, avg) * 1.15 || 1;
                  return (
                    <li key={g.key}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-700">{g.label}</span>
                        <span className="text-gray-900"><b>{avg.toFixed(1)}</b> / {need} ชม.</span>
                      </div>
                      <div className="relative h-3 bg-gray-100 rounded-sm" role="meter" aria-valuemin={0} aria-valuemax={need} aria-valuenow={Number(avg.toFixed(1))} aria-label={`${g.label} เฉลี่ย ${avg.toFixed(1)} จากเกณฑ์ ${need} ชั่วโมง`}>
                        <div className="h-3 rounded-r" style={{ width: `${(avg / scale) * 100}%`, background: g.color }} />
                        <div className="absolute -top-1 -bottom-1 w-0.5 bg-gray-800" style={{ left: `${(need / scale) * 100}%` }} aria-hidden />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">รวม {fmt(total)} ชม.</p>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>

          {/* Pass rate per faculty / program: click a row to drill down */}
          {data.breakdown.length > 0 && (
            <Card
              title={`อัตราผ่านเกณฑ์ราย${faculty ? 'สาขา' : 'คณะ'}`}
              sub={`คลิกที่${faculty ? 'สาขา' : 'คณะ'}เพื่อดูรายละเอียด · เรียงตามจำนวนนักศึกษา`}
            >
              <div className="space-y-1">
                {data.breakdown.map((b) => {
                  const p = pct(b.passed, b.students);
                  return (
                    <button
                      key={b.name}
                      onClick={() => drill(b.name)}
                      className="w-full grid grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-green-50 text-left group"
                      title={`${b.name}: ผ่าน ${fmt(b.passed)} จาก ${fmt(b.students)} คน · มีชั่วโมง ${fmt(b.active)} คน · เฉลี่ย ${fmt(b.avg_hours)} ชม.`}
                    >
                      <span className="text-sm text-gray-800 truncate group-hover:text-green-700 group-hover:underline">{b.name}</span>
                      <span className="h-4 bg-gray-100 rounded-sm">
                        <span className="block h-4 rounded-r" style={{ width: `${Math.max(p, 0.5)}%`, background: SERIES }} />
                      </span>
                      <span className="text-sm text-gray-900 whitespace-nowrap w-40 text-right">
                        <b>{p.toFixed(1)}%</b> <span className="text-gray-500">({fmt(b.passed)}/{fmt(b.students)})</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {/* Monthly participation, last 12 months */}
            <Card title="การเข้าร่วมกิจกรรมรายเดือน" sub="12 เดือนล่าสุด (ครั้ง)">
              <div className="relative">
                <div className="h-48 flex items-end gap-1 border-b border-gray-300" onMouseLeave={() => setHoverMonth(null)}>
                  {months.map((m, i) => (
                    <div
                      key={m.month}
                      className="flex-1 h-full flex items-end cursor-default"
                      onMouseEnter={() => setHoverMonth(i)}
                      role="img"
                      aria-label={`${monthLabel(m.month)}: ${fmt(m.scans)} ครั้ง, ${fmt(m.students)} คน`}
                    >
                      <div
                        className="w-full rounded-t"
                        style={{ height: `${(m.scans / maxScans) * 100}%`, background: SERIES, opacity: hoverMonth === null || hoverMonth === i ? 1 : 0.45 }}
                      />
                    </div>
                  ))}
                </div>
                {hoverMonth !== null && (
                  <div
                    className="absolute top-0 -translate-x-1/2 bg-gray-900 text-white text-xs rounded-md px-2 py-1 pointer-events-none whitespace-nowrap"
                    style={{ left: `${((hoverMonth + 0.5) / 12) * 100}%` }}
                  >
                    {monthLabel(months[hoverMonth].month)} · {fmt(months[hoverMonth].scans)} ครั้ง · {fmt(months[hoverMonth].students)} คน
                  </div>
                )}
                <div className="flex gap-1 mt-1">
                  {months.map((m) => (
                    <span key={m.month} className="flex-1 text-center text-[10px] text-gray-500">{monthLabel(m.month)}</span>
                  ))}
                </div>
              </div>
            </Card>

            {/* Top activities */}
            <Card title="กิจกรรมที่มีผู้เข้าร่วมมากที่สุด" sub="10 อันดับ (นับเฉพาะนักศึกษาในขอบเขตนี้) · คลิกเพื่อดูรายชื่อผู้เข้าร่วม">
              {top.length === 0 ? (
                <p className="text-sm text-gray-600">ไม่พบข้อมูล</p>
              ) : (
                <ol className="space-y-2">
                  {top.map((a, i) => (
                    <li key={a.id}>
                      <button
                        onClick={() => setDetailOf({ id: a.id, name: a.name })}
                        className="w-full text-left text-sm rounded-lg px-2 py-1 -mx-2 hover:bg-green-50 group"
                        aria-label={`ดูรายละเอียดกิจกรรม ${a.name}`}
                      >
                        <div className="flex justify-between gap-3">
                          <span className="text-gray-800 truncate group-hover:text-green-700 group-hover:underline" title={a.name}>{i + 1}. {a.name}</span>
                          <span className="text-gray-900 whitespace-nowrap"><b>{fmt(a.participants)}</b> คน · <span className="text-gray-500">{GROUP_LABEL[a.group]}</span></span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-sm mt-1">
                          <div className="h-1.5 rounded-r" style={{ width: `${pct(a.participants, top[0].participants)}%`, background: SERIES }} />
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>

          {/* Every activity joined by students in scope */}
          <Card title="กิจกรรมทั้งหมด" sub={`${fmt(data.activities.length)} กิจกรรมที่นักศึกษาในขอบเขตนี้เข้าร่วม · คลิกเพื่อดูรายชื่อผู้เข้าร่วม`}>
            <input
              value={activityQuery}
              onChange={(e) => setActivityQuery(e.target.value)}
              placeholder="ค้นหาชื่อกิจกรรม"
              aria-label="ค้นหาชื่อกิจกรรม"
              className="w-full sm:w-72 mb-3 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            {shownActivities.length === 0 ? (
              <p className="text-sm text-gray-600">ไม่พบข้อมูล</p>
            ) : (
              <div className="overflow-auto max-h-96 border rounded-lg">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600 text-left sticky top-0">
                    <tr>
                      <th className="px-3 py-2">กิจกรรม</th>
                      <th className="px-3 py-2">ประเภท</th>
                      <th className="px-3 py-2">วันที่จัด</th>
                      <th className="px-3 py-2 text-right">ผู้เข้าร่วม (คน)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {shownActivities.map((a) => (
                      <tr key={a.id} className="hover:bg-green-50 cursor-pointer" onClick={() => setDetailOf({ id: a.id, name: a.name })}>
                        <td className="px-3 py-2">
                          <button
                            onClick={(e) => { e.stopPropagation(); setDetailOf({ id: a.id, name: a.name }); }}
                            className="text-left text-green-700 hover:underline"
                          >
                            {a.name}
                          </button>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">{GROUP_LABEL[a.group]}</td>
                        <td className="px-3 py-2 whitespace-nowrap text-gray-600">
                          {a.start ? new Date(a.start).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'medium' }) : '-'}
                        </td>
                        <td className="px-3 py-2 text-right">{fmt(a.participants)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      {/* Program level: student list, click a student for their full record */}
      {program && (
        <Card title="รายชื่อนักศึกษา" sub="คลิกที่นักศึกษาเพื่อดูรายละเอียดรายบุคคล">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {(['all', 'passed', 'failed'] as Status[]).map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={`px-3 py-1.5 rounded-lg text-sm border ${status === s ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'}`}
              >
                {STATUS_LABEL[s]}
              </button>
            ))}
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ค้นหารหัสหรือชื่อ"
              aria-label="ค้นหารหัสหรือชื่อนักศึกษา"
              className="ml-auto w-56 border border-gray-300 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            {students && <span className="text-sm text-gray-600 flex items-center gap-1"><Users className="w-4 h-4" aria-hidden /> {fmt(shown.length)} คน</span>}
          </div>
          {!students ? (
            <Loader2 className="w-6 h-6 animate-spin text-green-600" />
          ) : shown.length === 0 ? (
            <p className="text-sm text-gray-600">ไม่พบข้อมูล</p>
          ) : (
            <div className="overflow-x-auto border rounded-lg">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-gray-600 text-left">
                  <tr>
                    <th className="px-3 py-2">รหัสนักศึกษา</th>
                    <th className="px-3 py-2">ชื่อ-สกุล</th>
                    <th className="px-3 py-2">กลุ่ม</th>
                    {GROUPS.map((g) => <th key={g.key} className="px-3 py-2 text-right">{g.label}</th>)}
                    <th className="px-3 py-2 text-right">รวม</th>
                    <th className="px-3 py-2">ผล</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {shown.map((s) => {
                    const req = data?.criteria[s.level_group === 'Q' ? 'Q' : 'P'];
                    return (
                      <tr key={s.std_code} className="hover:bg-green-50 cursor-pointer" onClick={() => setOpenStudent(s.std_code)}>
                        <td className="px-3 py-2 font-mono">
                          <button onClick={(e) => { e.stopPropagation(); setOpenStudent(s.std_code); }} className="text-green-700 hover:underline">
                            {s.std_code}
                          </button>
                        </td>
                        <td className="px-3 py-2">{`${s.title ?? ''}${s.name}` || '-'}</td>
                        <td className="px-3 py-2">{s.level_group === 'Q' ? 'เทียบโอน' : 'ปกติ'}</td>
                        {([s.c, s.f, s.r] as const).map((v, i) => (
                          <td key={i} className="px-3 py-2 text-right">
                            {v}{req && <span className="text-gray-400">/{req[GROUPS[i].key]}</span>}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right font-medium">{s.c + s.f + s.r}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex items-center gap-1 ${s.passed ? 'text-green-700' : 'text-amber-700'}`}>
                            {s.passed ? <CheckCircle2 className="w-4 h-4" aria-hidden /> : <Activity className="w-4 h-4" aria-hidden />}
                            {s.passed ? 'ผ่าน' : 'ไม่ผ่าน'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {detailOf && (
        <ActivityDetailDialog
          activityId={detailOf.id}
          onClose={() => setDetailOf(null)}
          onParticipants={() => { setOpenActivity(detailOf); setDetailOf(null); }}
        />
      )}
      {openActivity && (
        <ParticipantsDialog
          activityId={String(openActivity.id)}
          activityName={openActivity.name}
          filter={params.toString()}
          onStudent={setOpenStudent}
          onClose={() => setOpenActivity(null)}
        />
      )}
      {openStudent && <StudentDetailDialog stdCode={openStudent} onClose={() => setOpenStudent(null)} />}
    </div>
  );
}
