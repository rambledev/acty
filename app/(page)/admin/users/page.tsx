'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pencil, KeyRound, Trash2, Loader2, X } from 'lucide-react';

interface Staff {
  id: number;
  empCode: string | null;
  email: string;
  title: string | null;
  name: string;
  faculty: string | null;
  department: string | null;
  role: 'ADMIN' | 'EMPLOYEE' | 'EXECUTIVE';
  lastLoginAt: string | null;
  _count: { activities: number };
}

type Dialog =
  | { kind: 'form'; user: Staff | null } // null = create
  | { kind: 'password'; user: Pick<Staff, 'empCode' | 'name'>; password: string }
  | { kind: 'delete'; user: Staff }
  | null;

const field = 'w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-500';
const ROLE_LABEL = { ADMIN: 'ผู้ดูแลระบบ', EMPLOYEE: 'เจ้าหน้าที่', EXECUTIVE: 'ผู้บริหาร' };
const ROLE_BADGE = { ADMIN: 'bg-red-100 text-red-800', EMPLOYEE: 'bg-blue-100 text-blue-800', EXECUTIVE: 'bg-amber-100 text-amber-800' };

async function api(url: string, init?: RequestInit) {
  console.log('[AdminUsersPage][api] START', { url, method: init?.method ?? 'GET' });
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } });
  const data = await res.json();
  if (process.env.NODE_ENV === 'development') {
    console.group('[DEV] API Response');
    console.log('URL:', url);
    console.log('Response:', data);
    console.groupEnd();
  }
  if (!res.ok) {
    console.error('[AdminUsersPage][api] ERROR', { url, status: res.status, data });
    throw new Error(data.error || 'ระบบกำลังดำเนินการ กรุณาลองใหม่อีกครั้ง');
  }
  console.log('[AdminUsersPage][api] END', { url });
  return data;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<Staff[] | null>(null);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api('/api/admin/users').then(setUsers).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!users || !q) return users ?? [];
    return users.filter((u) =>
      [u.empCode, u.name, u.email, u.faculty, u.department].some((v) => v?.toLowerCase().includes(q)),
    );
  }, [users, search]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = (e: React.FormEvent<HTMLFormElement>, user: Staff | null) => {
    e.preventDefault();
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)));
    run(async () => {
      if (user) {
        await api(`/api/admin/users/${user.id}`, { method: 'PATCH', body });
        setDialog(null);
      } else {
        const data = await api('/api/admin/users', { method: 'POST', body });
        setDialog({ kind: 'password', user: data.user, password: data.password });
      }
      load();
    });
  };

  const handleReset = (user: Staff) =>
    run(async () => {
      if (!confirm(`รีเซ็ตรหัสผ่านของ ${user.empCode ?? user.name}? รหัสเดิมจะใช้ไม่ได้ทันที`)) return;
      const data = await api(`/api/admin/users/${user.id}`, { method: 'PATCH', body: JSON.stringify({ resetPassword: true }) });
      setDialog({ kind: 'password', user, password: data.password });
    });

  const handleDelete = (user: Staff) =>
    run(async () => {
      await api(`/api/admin/users/${user.id}`, { method: 'DELETE' });
      setDialog(null);
      load();
    });

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">จัดการผู้ใช้งาน</h1>
          <p className="text-gray-600">บัญชีเจ้าหน้าที่และผู้ดูแลระบบ</p>
        </div>
        <button
          onClick={() => setDialog({ kind: 'form', user: null })}
          className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
        >
          <Plus className="w-5 h-5" /> เพิ่มผู้ใช้
        </button>
      </div>

      {error && !dialog && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหารหัส ชื่อ หน่วยงาน"
          aria-label="ค้นหาผู้ใช้"
          className={`${field} pl-9`}
        />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
        {!users ? (
          <div className="p-6"><Loader2 className="w-6 h-6 animate-spin text-green-600" /></div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-600 text-left">
              <tr>
                <th className="px-4 py-3">รหัสผู้ใช้</th>
                <th className="px-4 py-3">ชื่อ</th>
                <th className="px-4 py-3">หน่วยงาน</th>
                <th className="px-4 py-3">สิทธิ์</th>
                <th className="px-4 py-3 text-right">กิจกรรม</th>
                <th className="px-4 py-3">เข้าใช้ล่าสุด</th>
                <th className="px-4 py-3"><span className="sr-only">จัดการ</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono">{u.empCode ?? <span className="text-gray-400">{u.email}</span>}</td>
                  <td className="px-4 py-3">{u.title}{u.name}</td>
                  <td className="px-4 py-3 text-gray-600">{u.faculty ?? '-'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs ${ROLE_BADGE[u.role]}`}>
                      {ROLE_LABEL[u.role]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">{u._count.activities}</td>
                  <td className="px-4 py-3 text-gray-600">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' }) : '-'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setDialog({ kind: 'form', user: u })} title="แก้ไข" aria-label={`แก้ไข ${u.name}`} className="p-2 rounded hover:bg-gray-100">
                        <Pencil className="w-4 h-4 text-gray-600" />
                      </button>
                      <button onClick={() => handleReset(u)} disabled={busy} title="รีเซ็ตรหัสผ่าน" aria-label={`รีเซ็ตรหัสผ่าน ${u.name}`} className="p-2 rounded hover:bg-gray-100 disabled:opacity-50">
                        <KeyRound className="w-4 h-4 text-amber-600" />
                      </button>
                      <button onClick={() => setDialog({ kind: 'delete', user: u })} title="ลบ" aria-label={`ลบ ${u.name}`} className="p-2 rounded hover:bg-gray-100">
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">ไม่พบข้อมูล</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {dialog && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl w-full max-w-lg p-6 space-y-4 relative">
            <button onClick={() => setDialog(null)} aria-label="ปิด" className="absolute top-4 right-4 p-1 rounded hover:bg-gray-100">
              <X className="w-5 h-5" />
            </button>
            {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>}

            {dialog.kind === 'form' && (
              <form onSubmit={(e) => handleSave(e, dialog.user)} className="space-y-4">
                <h2 className="text-lg font-bold">{dialog.user ? 'แก้ไขผู้ใช้' : 'เพิ่มผู้ใช้'}</h2>
                {!dialog.user && (
                  <label className="block">
                    <span className="text-sm font-medium text-gray-700">รหัสผู้ใช้ * (เช่น emp-30)</span>
                    <input name="empCode" required pattern="[a-zA-Z0-9][a-zA-Z0-9_\-]{1,29}" className={field} />
                  </label>
                )}
                <div className="grid grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-sm font-medium text-gray-700">คำนำหน้า</span>
                    <input name="title" defaultValue={dialog.user?.title ?? ''} className={field} />
                  </label>
                  <label className="block col-span-2">
                    <span className="text-sm font-medium text-gray-700">ชื่อ *</span>
                    <input name="name" required defaultValue={dialog.user?.name ?? ''} className={field} />
                  </label>
                </div>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">หน่วยงาน</span>
                  <input name="faculty" defaultValue={dialog.user?.faculty ?? ''} className={field} />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">สังกัด / กลุ่มหน่วยงาน</span>
                  <input name="department" defaultValue={dialog.user?.department ?? ''} className={field} />
                </label>
                {!dialog.user && (
                  <label className="block">
                    <span className="text-sm font-medium text-gray-700">อีเมล (ไม่บังคับ)</span>
                    <input name="email" type="email" className={field} />
                  </label>
                )}
                <label className="block">
                  <span className="text-sm font-medium text-gray-700">สิทธิ์</span>
                  <select name="role" defaultValue={dialog.user?.role ?? 'EMPLOYEE'} className={field}>
                    <option value="EMPLOYEE">เจ้าหน้าที่</option>
                    <option value="ADMIN">ผู้ดูแลระบบ</option>
                    <option value="EXECUTIVE">ผู้บริหาร</option>
                  </select>
                  <span className="block text-xs text-gray-500 mt-1">
                    ผู้บริหาร: เว้น &quot;หน่วยงาน&quot; ว่าง = ระดับมหาวิทยาลัย, ใส่ชื่อคณะ (เช่น คณะครุศาสตร์) = เห็นเฉพาะคณะนั้น · เข้าสู่ระบบด้วยอีเมล @rmu.ac.th
                  </span>
                </label>
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setDialog(null)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200">ยกเลิก</button>
                  <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700 disabled:opacity-50">
                    {busy ? 'กำลังบันทึก...' : 'บันทึก'}
                  </button>
                </div>
              </form>
            )}

            {dialog.kind === 'password' && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold">รหัสผ่านของ {dialog.user.empCode}</h2>
                <p className="text-sm text-gray-600">คัดลอกเก็บไว้ตอนนี้ ระบบจะไม่แสดงรหัสนี้อีก</p>
                <p className="text-3xl font-mono tracking-widest text-center bg-gray-50 border rounded-lg py-4 select-all">{dialog.password}</p>
                <div className="flex justify-end">
                  <button onClick={() => setDialog(null)} className="px-4 py-2 rounded-lg bg-green-600 text-white hover:bg-green-700">เรียบร้อย</button>
                </div>
              </div>
            )}

            {dialog.kind === 'delete' && (
              <div className="space-y-4">
                <h2 className="text-lg font-bold">ลบผู้ใช้ {dialog.user.empCode ?? dialog.user.name}?</h2>
                <p className="text-sm text-gray-600">
                  กิจกรรมที่ผู้ใช้นี้สร้าง ({dialog.user._count.activities} รายการ) จะยังอยู่ แต่จะไม่มีชื่อผู้สร้าง
                </p>
                <div className="flex justify-end gap-3">
                  <button onClick={() => setDialog(null)} className="px-4 py-2 rounded-lg bg-gray-100 hover:bg-gray-200">ยกเลิก</button>
                  <button onClick={() => handleDelete(dialog.user)} disabled={busy} className="px-4 py-2 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50">
                    {busy ? 'กำลังลบ...' : 'ลบ'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
