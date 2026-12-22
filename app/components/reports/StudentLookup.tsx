'use client';

import { useEffect, useState } from 'react';
import { Search, Loader2, CheckCircle2, Clock } from 'lucide-react';
import { getJson } from '@/app/(page)/admin/reports/ReportDrilldown';
import StudentDetailDialog from './StudentDetailDialog';

interface Option { name: string; programs: string[] }
interface Row {
  std_code: string; title: string | null; name: string; faculty: string; program: string;
  c: number; f: number; r: number; passed: boolean;
}

// Search students by code / name, with a faculty > program dropdown (scope enforced by the API)
export default function StudentLookup() {
  const [options, setOptions] = useState<Option[]>([]);
  const [q, setQ] = useState('');
  const [faculty, setFaculty] = useState('');
  const [program, setProgram] = useState('');
  const [status, setStatus] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    getJson('/api/students/lookup?options=1')
      .then((d: { faculties: Option[]; scope: string | null }) => {
        setOptions(d.faculties);
        if (d.scope && d.faculties[0]) setFaculty(d.faculties[0].name); // faculty executive: fixed faculty
        else if (d.faculties.length === 1) setFaculty(d.faculties[0].name);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  const programs = options.find((o) => o.name === faculty)?.programs ?? [];
  const locked = options.length === 1; // a single faculty (faculty executive) needs no choosing

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    console.log('[StudentLookup][search] START', { q, faculty, program, status });
    setLoading(true); setError('');
    try {
      const sp = new URLSearchParams({ q, faculty, program, status });
      const d = await getJson(`/api/students/lookup?${sp}`);
      setRows(d.students); setTotal(d.total);
      console.log('[StudentLookup][search] END', { count: d.students.length });
    } catch (err) {
      console.error('[StudentLookup][search] ERROR', { error: err, q, faculty, program, status });
      setError((err as Error).message);
    } finally { setLoading(false); }
  }

  const field = 'w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-green-500';

  return (
    <div className="p-4 lg:p-8 max-w-6xl mx-auto">
      <h1 className="text-2xl font-bold text-gray-800 mb-1">ตรวจสอบข้อมูลนักศึกษา</h1>
      <p className="text-sm text-gray-600 mb-4">ค้นหาจากรหัสนักศึกษา หรือชื่อ-สกุล และเลือกคณะ/สาขาเพื่อกรองรายชื่อ</p>

      <form onSubmit={search} className="bg-white rounded-xl shadow-sm border border-green-100 p-4 grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr_auto] mb-4">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="รหัสนักศึกษา, ชื่อ หรือ สกุล" className={field} aria-label="ค้นหา" />
        <select value={faculty} disabled={locked} onChange={(e) => { setFaculty(e.target.value); setProgram(''); }} className={field} aria-label="คณะ">
          <option value="">ทุกคณะ</option>
          {options.map((o) => <option key={o.name} value={o.name}>{o.name}</option>)}
        </select>
        <select value={program} disabled={!faculty} onChange={(e) => setProgram(e.target.value)} className={field} aria-label="สาขา">
          <option value="">ทุกสาขา</option>
          {programs.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={field} aria-label="ผลการประเมิน">
          <option value="">ผ่านและไม่ผ่าน</option>
          <option value="passed">ผ่านเกณฑ์</option>
          <option value="failed">ยังไม่ผ่านเกณฑ์</option>
        </select>
        <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} ค้นหา
        </button>
      </form>

      {error && <p className="text-red-600 mb-3">{error}</p>}
      {rows === null ? (
        <p className="text-gray-500">กรอกคำค้นหาหรือเลือกคณะ แล้วกด “ค้นหา”</p>
      ) : rows.length === 0 ? (
        <p className="text-gray-500">ไม่พบข้อมูลนักศึกษา</p>
      ) : (
        <>
          <p className="text-sm text-gray-600 mb-2">
            พบ {total.toLocaleString('th-TH')} คน{total > rows.length && ` (แสดง ${rows.length} คนแรก — ระบุคำค้นหาให้เจาะจงขึ้น)`}
          </p>
          <div className="bg-white rounded-xl shadow-sm border border-green-100 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-green-50 text-gray-700">
                <tr>
                  <th className="p-3 text-left">รหัสนักศึกษา</th><th className="p-3 text-left">ชื่อ-สกุล</th>
                  <th className="p-3 text-left">คณะ / สาขา</th>
                  <th className="p-3 text-right">ส่วนกลาง</th><th className="p-3 text-right">คณะ</th><th className="p-3 text-right">เสรี</th>
                  <th className="p-3 text-left">ผลการประเมิน</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.std_code} onClick={() => setOpen(s.std_code)} className="border-t border-gray-100 hover:bg-green-50 cursor-pointer text-gray-800">
                    <td className="p-3 font-mono">{s.std_code}</td>
                    <td className="p-3">{s.title ?? ''}{s.name}</td>
                    <td className="p-3">{s.faculty}<div className="text-xs text-gray-500">{s.program}</div></td>
                    <td className="p-3 text-right">{s.c}</td><td className="p-3 text-right">{s.f}</td><td className="p-3 text-right">{s.r}</td>
                    <td className="p-3">
                      {s.passed
                        ? <span className="inline-flex items-center gap-1 text-green-700"><CheckCircle2 className="w-4 h-4" />ผ่าน</span>
                        : <span className="inline-flex items-center gap-1 text-amber-700"><Clock className="w-4 h-4" />ยังไม่ผ่าน</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {open && <StudentDetailDialog stdCode={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
