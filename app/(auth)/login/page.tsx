'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import { Suspense } from 'react';
import OpenInChrome from '@/app/components/OpenInChrome';

const SHOW_STAFF_LOGIN = false;

type DemoRole = 'STUDENT' | 'EMPLOYEE' | 'ADMIN' | 'EXECUTIVE' | 'EXECUTIVE_FACULTY';
// Demo buttons are on until NEXT_PUBLIC_DEMO_LOGIN=0 is set at build time; the API refuses when off
const DEMO_ENABLED = process.env.NEXT_PUBLIC_DEMO_LOGIN !== '0';
const DEMO_ROLES: { role: DemoRole; label: string; className: string }[] = [
  { role: 'STUDENT',   label: 'นักศึกษา',     className: 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700' },
  { role: 'EMPLOYEE',  label: 'เจ้าหน้าที่',    className: 'bg-blue-50 hover:bg-blue-100 border-blue-200 text-blue-700' },
  { role: 'ADMIN',     label: 'ผู้ดูแลระบบ',   className: 'bg-red-50 hover:bg-red-100 border-red-200 text-red-700' },
  { role: 'EXECUTIVE', label: 'ผู้บริหารมหาวิทยาลัย', className: 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-700' },
  { role: 'EXECUTIVE_FACULTY', label: 'ผู้บริหารคณะ', className: 'bg-orange-50 hover:bg-orange-100 border-orange-200 text-orange-700' },
];

const GOOGLE_ERRORS: Record<string, string> = {
  domain: 'กรุณาเข้าสู่ระบบด้วยบัญชี @rmu.ac.th',
  not_registered: 'ไม่พบข้อมูลผู้ใช้ในระบบ กรุณาติดต่อเจ้าหน้าที่',
  cancelled: 'ยกเลิกการเข้าสู่ระบบแล้ว',
  expired: 'หมดเวลาการเข้าสู่ระบบ กรุณาลองใหม่อีกครั้ง',
  unavailable: 'ระบบกำลังดำเนินการ กรุณาลองใหม่อีกครั้ง',
  failed: 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
};

function LoginForm() {
  const searchParams = useSearchParams();
  const errorCode    = searchParams.get('error');
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState(errorCode ? GOOGLE_ERRORS[errorCode] ?? GOOGLE_ERRORS.failed : '');
  const router       = useRouter();
  const redirectTo   = searchParams.get('redirect');
  const [showStaff, setShowStaff] = useState(false);

  // Close the staff modal with Escape
  useEffect(() => {
    if (!showStaff) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !loading && setShowStaff(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showStaff, loading]);

  // Full-page redirect to Google; the callback sets the session cookie
  const handleGoogleLogin = () => {
    console.log('[LoginPage][handleGoogleLogin] START', { redirectTo });
    setLoading(true);
    window.location.href = `/api/auth/google${redirectTo ? `?redirect=${encodeURIComponent(redirectTo)}` : ''}`;
  };

  const handleEmpLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError('');
    setLoading(true);
    try {
      const res  = await fetch('/api/auth/staff-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ username: form.get('username'), password: form.get('password') }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'เข้าสู่ระบบไม่สำเร็จ');
      router.push(data.role === 'ADMIN' ? '/admin/dashboard' : '/emp/dashboard');
      router.refresh();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Demo login for presentations: one click per role, no password
  const handleDemoLogin = async (role: DemoRole) => {
    console.log('[LoginPage][handleDemoLogin] START', { role });
    setError('');
    setLoading(true);
    try {
      const res  = await fetch('/api/auth/test-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role, redirect: redirectTo }),
      });
      const data = await res.json();
      if (process.env.NODE_ENV === 'development') {
        console.group('[DEV] API Response');
        console.log('URL:', '/api/auth/test-login');
        console.log('Response:', data);
        console.groupEnd();
      }
      if (!res.ok) throw new Error(data.error || 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      console.log('[LoginPage][handleDemoLogin] END', { redirect: data.redirect });
      router.push(data.redirect);
      router.refresh();
    } catch (err) {
      console.error('[LoginPage][handleDemoLogin] ERROR', { err, role });
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      setLoading(false);
    }
  };

  const fromScan = redirectTo?.startsWith('/scan/');

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-teal-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden border border-gray-100">

          {/* Header */}
          <div className="bg-gradient-to-br from-emerald-600 to-teal-700 px-8 pt-10 pb-8 text-center">
            <div className="relative w-28 h-28 mx-auto mb-4">
              <Image src="/acty-logo.png" alt="โลโก้ ACTY RMU" fill sizes="112px" className="object-contain rounded-full bg-white drop-shadow-lg" priority />
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">ACTY</h1>
            <p className="text-emerald-100 text-sm mt-1">ระบบสะสมชั่วโมงกิจกรรม</p>
            <p className="text-emerald-200 text-xs mt-0.5">มหาวิทยาลัยราชภัฏมหาสารคาม</p>
          </div>

          {/* Shown only outside Chrome: location and camera work best there */}
          <div className="px-8 pt-6 empty:hidden"><OpenInChrome /></div>

          <div className="px-8 py-8 space-y-4">

            {/* แจ้งเตือนถ้ามาจาก QR */}
            {fromScan && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 flex items-start gap-3">
                <span className="text-xl shrink-0">📱</span>
                <div>
                  <p className="text-amber-800 font-semibold text-sm">สแกน QR Code แล้ว</p>
                  <p className="text-amber-600 text-xs mt-0.5">เข้าสู่ระบบเพื่อบันทึกชั่วโมงกิจกรรม</p>
                </div>
              </div>
            )}

            {/* Error */}
            {error && !showStaff && (
              <div className="bg-red-50 border border-red-200 rounded-2xl px-4 py-3 text-red-700 text-sm">
                {error}
              </div>
            )}

            {DEMO_ENABLED && (<>
            {/* ── Demo: present the system without a real login ── */}
            <div className="space-y-2">
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wider text-center">ทดลองใช้งานระบบ</p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_ROLES.map(({ role, label, className }) => (
                  <button
                    key={role}
                    onClick={() => handleDemoLogin(role)}
                    disabled={loading}
                    className={`py-3 rounded-xl text-sm font-semibold border last:odd:col-span-2 transition-all active:scale-[.98] disabled:opacity-50 ${className}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-xs text-gray-300">เข้าสู่ระบบจริง</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>
            </>)}

            {/* ── ปุ่มหลัก: นักศึกษา ── */}
            <div className="space-y-2">
              <p className="text-xs text-gray-400 font-medium uppercase tracking-wider text-center">นักศึกษา</p>
              <button
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full relative bg-white border-2 border-gray-200 hover:border-emerald-400 rounded-2xl px-4 py-4 flex items-center gap-4 transition-all hover:shadow-md active:scale-[.98] disabled:opacity-50 group"
              >
                {/* Google icon */}
                <div className="w-10 h-10 rounded-full bg-white shadow-md flex items-center justify-center shrink-0 border border-gray-100">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                </div>
                <div className="text-left flex-1">
                  <p className="font-semibold text-gray-800 text-sm group-hover:text-emerald-700">
                    {fromScan ? '🎯 เข้าสู่ระบบเพื่อสแกน QR' : 'เข้าสู่ระบบด้วย Google'}
                  </p>
                  <p className="text-xs text-gray-400">@rmu.ac.th</p>
                </div>
                {loading && (
                  <svg className="animate-spin w-4 h-4 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                )}
              </button>
            </div>

            {/* divider */}
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-100" />
              <span className="text-xs text-gray-300">บุคลากร</span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>

            {/* ── staff: opens username/password modal (hidden for now; flip SHOW_STAFF_LOGIN to bring it back) ── */}
            {SHOW_STAFF_LOGIN && <button
              onClick={() => { setError(''); setShowStaff(true); }}
              disabled={loading}
              className="w-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 py-2.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-50"
            >
              สำหรับเจ้าหน้าที่
            </button>}



          </div>
        </div>

      </div>

      {/* Staff login modal */}
      {showStaff && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
          onClick={() => !loading && setShowStaff(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-login-title"
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="staff-login-title" className="text-lg font-bold text-gray-800">เข้าสู่ระบบเจ้าหน้าที่</h2>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-xl px-3 py-2 text-red-700 text-sm">{error}</div>
            )}
            <form onSubmit={handleEmpLogin} className="space-y-3">
              <input
                name="username"
                required
                autoFocus
                autoComplete="username"
                placeholder="รหัสผู้ใช้ (เช่น emp-01)"
                aria-label="รหัสผู้ใช้"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-blue-400"
              />
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="รหัสผ่าน"
                aria-label="รหัสผ่าน"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-blue-400"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowStaff(false)}
                  disabled={loading}
                  className="flex-1 border border-gray-200 text-gray-600 hover:bg-gray-50 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                >
                  {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600" />
      </div>
    }>
      <LoginForm />
    </Suspense>
  );
}