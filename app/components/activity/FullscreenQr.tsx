// Full-screen rotating (protected) QR for a projector: activity name, big QR and a countdown to the next code
'use client';

import { useEffect, useRef, useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import type { LiveQr } from '@/lib/use-live-qr';

export default function FullscreenQr({ activityName, qr, image, onClose }: {
  activityName: string; qr: LiveQr; image: string; onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  // Parents pass a new onClose each render (every QR refresh); a ref keeps the fullscreen effect from re-running
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // A new qr object arrives on every refresh, carrying the seconds left in its slot
  useEffect(() => { setDeadline(Date.now() + (qr.nextInSec ?? 0) * 1000); }, [qr]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    console.log('[FullscreenQr] open');
    ref.current?.requestFullscreen?.().catch(() => { /* not allowed (e.g. iOS): the fixed overlay still fills the window */ });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    // Leaving browser fullscreen (Esc / system gesture) closes the overlay too
    const onFs = () => { if (!document.fullscreenElement) closeRef.current(); };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const left = Math.max(0, Math.ceil((deadline - now) / 1000));
  const rotateSec = qr.rotateSec ?? 1;

  return (
    <div ref={ref} role="dialog" aria-modal="true" aria-label={`QR Code เต็มจอ ${activityName}`}
      className="fixed inset-0 z-[60] bg-white flex flex-col items-center justify-center p-6 gap-4 overflow-auto">
      <button onClick={onClose} aria-label="ปิดเต็มจอ" className="absolute top-4 right-4 p-3 rounded-xl bg-gray-100 hover:bg-gray-200">
        <X className="w-6 h-6 text-gray-700" />
      </button>
      <h1 className="text-2xl md:text-4xl font-bold text-gray-900 text-center max-w-5xl">{activityName}</h1>
      <p className="text-gray-700 text-lg">สแกน QR Code เพื่อบันทึกการเข้าร่วมกิจกรรม</p>
      {image && (
        // eslint-disable-next-line @next/next/no-img-element -- data URL, nothing to optimise
        <img src={image} alt={`QR Code ${activityName}`} className="w-[min(70vh,85vw)] h-[min(70vh,85vw)]" />
      )}
      <div className="w-[min(70vh,85vw)]">
        <div className="flex items-center justify-between text-gray-800 text-lg font-medium mb-2">
          <span className="flex items-center gap-2"><RefreshCw className="w-5 h-5" aria-hidden /> QR ใหม่ในอีก</span>
          <span className="text-3xl font-bold tabular-nums">{left} วินาที</span>
        </div>
        <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
          <div className="h-2 bg-green-600 transition-[width] duration-200" style={{ width: `${(left / rotateSec) * 100}%` }} />
        </div>
        <p className="text-sm text-gray-600 text-center mt-2">QR Code เปลี่ยนทุก {rotateSec} วินาที · ใช้แล้ว {qr.currentUses.toLocaleString('th-TH')} / {qr.maxUses.toLocaleString('th-TH')} คน</p>
      </div>
    </div>
  );
}
