'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { Loader2, Clock, MessageCircle, RefreshCw } from 'lucide-react';
import LogoutButton from '@/app/components/LogoutButton';

const LINE_ID = 'ramblesoft';
const LINE_URL = `https://line.me/ti/p/~${LINE_ID}`;
const ROLES = [
  { value: 'EMPLOYEE', label: 'เจ้าหน้าที่', hint: 'สร้างกิจกรรมและ QR Code' },
  { value: 'EXECUTIVE', label: 'ผู้บริหาร', hint: 'ดู Dashboard และรายงาน' },
];
const LABEL: Record<string, string> = Object.fromEntries(ROLES.map((r) => [r.value, r.label]));

interface Status { state: 'choose' | 'waiting' | 'approved'; requestedRole?: string; name?: string; email?: string; home?: string }

// First login with an email that has no role: pick one, then wait for an admin to approve it
export default function PendingPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [role, setRole] = useState('EMPLOYEE');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    console.log('[PendingPage][load] START');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/role-request');
      if (res.status === 401) { window.location.href = '/login'; return; }
      const data: Status = await res.json();
      if (process.env.NODE_ENV === 'development') {
        console.group('[DEV] API Response');
        console.log('URL:', '/api/auth/role-request');
        console.log('Response:', data);
        console.groupEnd();
      }
      if (data.state === 'approved' && data.home) { window.location.href = data.home; return; }
      setStatus(data);
      console.log('[PendingPage][load] END', { state: data.state });
    } catch (err) {
      console.error('[PendingPage][load] ERROR', { error: err });
      setError('ไม่สามารถตรวจสอบสถานะได้ กรุณาลองใหม่อีกครั้ง');
    } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    console.log('[PendingPage][submit] START', { role });
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/auth/role-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'กรุณาลองใหม่อีกครั้ง');
      setStatus((s) => ({ ...s, ...data }));
      console.log('[PendingPage][submit] END', data);
    } catch (err) {
      console.error('[PendingPage][submit] ERROR', { error: err, role });
      setError(err instanceof Error ? err.message : 'กรุณาลองใหม่อีกครั้ง');
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-lg border border-green-100 w-full max-w-md p-6 text-gray-800">
        <div className="flex items-center gap-3 mb-4">
          <Image src="/acty-logo.png" alt="โลโก้ ACTY RMU" width={48} height={48} className="rounded-full" priority />
          <div>
            <h1 className="text-xl font-bold">ACTY</h1>
            {status?.email && <p className="text-xs text-gray-600">{status.name} · {status.email}</p>}
          </div>
        </div>

        {!status ? (
          <Loader2 className="w-6 h-6 animate-spin text-green-600" />
        ) : status.state === 'choose' ? (
          <form onSubmit={submit} className="space-y-3">
            <h2 className="font-semibold">เลือกบทบาทที่ต้องการใช้งาน</h2>
            <p className="text-sm text-gray-600">เข้าสู่ระบบครั้งแรก ยังไม่มีบทบาทในระบบ กรุณาเลือกบทบาทที่ต้องการ และรอผู้ดูแลระบบอนุมัติก่อนจึงจะเข้าใช้งานได้</p>
            {ROLES.map((r) => (
              <label key={r.value} className={`flex gap-3 items-start border rounded-lg p-3 cursor-pointer ${role === r.value ? 'border-green-500 bg-green-50' : 'border-gray-200'}`}>
                <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} className="mt-1" />
                <span><b>{r.label}</b><span className="block text-xs text-gray-600">{r.hint}</span></span>
              </label>
            ))}
            <button type="submit" disabled={busy} className="w-full py-2.5 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 disabled:opacity-50">ส่งคำขอ</button>
          </form>
        ) : (
          <div className="space-y-3">
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg p-3">
              <Clock className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
              <div className="text-sm">
                <b>กรุณารอผู้ดูแลระบบอนุมัติการใช้งาน</b>
                <p className="text-gray-700">ส่งคำขอบทบาท “{LABEL[status.requestedRole ?? ''] ?? '-'}” แล้ว เมื่อได้รับอนุมัติจึงจะเข้าใช้งานได้ หากต้องการให้ดำเนินการเร็วขึ้น สามารถติดต่อผู้ดูแลระบบได้</p>
              </div>
            </div>
            <a href={LINE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 w-full py-2.5 bg-[#06C755] text-white rounded-lg font-medium hover:opacity-90">
              <MessageCircle className="w-5 h-5" /> ติดต่อผู้ดูแลระบบผ่านไลน์ (ID: {LINE_ID})
            </a>
            <button onClick={load} disabled={busy} className="flex items-center justify-center gap-2 w-full py-2.5 border border-green-600 text-green-700 rounded-lg font-medium hover:bg-green-50 disabled:opacity-50">
              <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} /> ตรวจสอบสถานะอีกครั้ง
            </button>
          </div>
        )}
        {error && <p className="text-red-600 text-sm mt-3">{error}</p>}
        <div className="mt-4 flex justify-end"><LogoutButton /></div>
      </div>
    </div>
  );
}
