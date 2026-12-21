// "เปิดด้วย Chrome": in-app browsers (LINE, Facebook, Messenger, Instagram...) often block location and camera,
// so offer to reopen the current page in Chrome. Plus per-device steps to allow location.
'use client';

import { useEffect, useState } from 'react';
import { Chrome, Copy, Check, MapPin } from 'lucide-react';

type Env = { android: boolean; ios: boolean; inApp: boolean; chrome: boolean };

function detect(): Env {
  const ua = navigator.userAgent;
  const android = /Android/i.test(ua);
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const inApp = /Line\/|FBAN|FBAV|FB_IAB|Instagram|MicroMessenger|Twitter|TikTok|; wv\)/i.test(ua);
  const chrome = !inApp && (/CriOS/i.test(ua) || (/Chrome\//.test(ua) && !/Edg\/|OPR\/|SamsungBrowser/i.test(ua)));
  return { android, ios, inApp, chrome };
}

export default function OpenInChrome({ className = '' }: { className?: string }) {
  const [env, setEnv] = useState<Env | null>(null);
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  useEffect(() => setEnv(detect()), []);

  if (!env || env.chrome) return null; // already in Chrome (or not yet detected on the client)

  const open = () => {
    const url = new URL(window.location.href);
    console.log('[OpenInChrome][open] START', { ...env });
    if (env.android) {
      // Android intent: opens Chrome, or the Play Store page when Chrome is missing
      window.location.href = `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;package=com.android.chrome;end`;
    } else if (env.ios) {
      window.location.href = `googlechromes://${url.host}${url.pathname}${url.search}`;
      // Nothing happens when Chrome is not installed: say so after a moment
      setTimeout(() => setNote('หากไม่เปิด Chrome แสดงว่ายังไม่ได้ติดตั้ง กรุณาติดตั้ง Google Chrome จาก App Store หรือคัดลอกลิงก์ไปเปิดในเบราว์เซอร์'), 1500);
    } else {
      setNote('กรุณาคัดลอกลิงก์ แล้วเปิดในเบราว์เซอร์ Google Chrome');
    }
  };
  const copy = async () => {
    await navigator.clipboard?.writeText(window.location.href).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`space-y-2 ${className}`}>
      {env.inApp && (
        <p className="text-sm rounded-lg bg-amber-50 text-amber-900 p-3">
          คุณกำลังเปิดผ่านแอป (เช่น LINE หรือ Facebook) ซึ่งอาจใช้กล้องหรือตำแหน่งไม่ได้ แนะนำให้เปิดด้วย Chrome
        </p>
      )}
      <div className="flex gap-2">
        {(env.android || env.ios) && (
          <button type="button" onClick={open}
            className="flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-blue-600 text-blue-700 font-semibold hover:bg-blue-50">
            <Chrome className="w-5 h-5" aria-hidden /> เปิดด้วย Chrome
          </button>
        )}
        <button type="button" onClick={copy}
          className={`flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-gray-300 text-gray-800 hover:bg-gray-50 ${env.android || env.ios ? '' : 'flex-1'}`}
          aria-label="คัดลอกลิงก์">
          {copied ? <Check className="w-5 h-5 text-green-600" aria-hidden /> : <Copy className="w-5 h-5" aria-hidden />}
          {env.android || env.ios ? (copied ? 'คัดลอกแล้ว' : '') : (copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์ไปเปิดใน Chrome')}
        </button>
      </div>
      {note && <p className="text-sm text-gray-700" role="status">{note}</p>}
    </div>
  );
}

// Steps to allow location, for when the browser refused it
export function LocationHelp() {
  return (
    <details className="text-left text-sm text-gray-800 rounded-xl border border-gray-200 bg-white p-3" open>
      <summary className="cursor-pointer font-semibold flex items-center gap-2"><MapPin className="w-4 h-4 text-green-600" aria-hidden /> วิธีเปิดการเข้าถึงตำแหน่ง</summary>
      <ul className="mt-2 space-y-2 list-disc list-inside">
        <li><b>Android (Chrome):</b> เปิด Location ในแถบตั้งค่าด่วนของโทรศัพท์ แล้วแตะไอคอนด้านซ้ายของช่อง URL &gt; สิทธิ์ &gt; ตำแหน่ง &gt; อนุญาต จากนั้นรีเฟรชหน้า</li>
        <li><b>iPhone / iPad:</b> การตั้งค่า &gt; ความเป็นส่วนตัวและความปลอดภัย &gt; บริการหาตำแหน่ง ให้เปิดไว้ แล้วเลือก Chrome (หรือ Safari) &gt; &quot;ขณะใช้แอป&quot; และเปิด &quot;ตำแหน่งที่แม่นยำ&quot; จากนั้นรีเฟรชหน้า</li>
        <li><b>คอมพิวเตอร์ (Chrome):</b> คลิกไอคอนด้านซ้ายของช่อง URL &gt; ตำแหน่ง &gt; อนุญาต แล้วรีเฟรชหน้า</li>
        <li>หากเปิดผ่าน LINE หรือ Facebook ให้กด &quot;เปิดด้วย Chrome&quot; ก่อน</li>
      </ul>
    </details>
  );
}
