// Activity QR code for display. Rotating (protected) codes refetch when their token changes.
'use client';

import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export type LiveQr = {
  code: string; scanCode: string; maxUses: number; currentUses: number; expiredAt: string | null;
  radiusM: number | null; rotateSec: number | null; nextInSec: number | null;
};
export type LiveQrState = { status: 'loading' | 'none' | 'ok' | 'error'; qr: LiveQr | null; url: string; image: string };

export function useLiveQr(activityId: number | string | null, enabled = true): LiveQrState {
  const [state, setState] = useState<LiveQrState>({ status: 'loading', qr: null, url: '', image: '' });

  useEffect(() => {
    if (!enabled || activityId == null) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      console.log('[useLiveQr][load] START', { activityId });
      try {
        const res = await fetch(`/api/activities/${activityId}/qrcode`);
        if (res.status === 404) { if (alive) setState({ status: 'none', qr: null, url: '', image: '' }); return; }
        const data = await res.json();
        if (process.env.NODE_ENV === 'development') {
          console.group('[DEV] API Response');
          console.log('URL:', `/api/activities/${activityId}/qrcode`);
          console.log('Response:', data);
          console.groupEnd();
        }
        if (!res.ok) throw new Error(`qrcode API ${res.status}`);
        const qr: LiveQr = data.qrCode;
        const url = `${process.env.NEXT_PUBLIC_APP_URL || window.location.origin}/scan/${qr.scanCode}`;
        const image = await QRCode.toDataURL(url, { width: 400, margin: 2, errorCorrectionLevel: 'H' });
        if (!alive) return;
        setState({ status: 'ok', qr, url, image });
        if (qr.rotateSec && qr.nextInSec != null) timer = setTimeout(load, qr.nextInSec * 1000 + 300);
        console.log('[useLiveQr][load] END', { rotateSec: qr.rotateSec, nextInSec: qr.nextInSec });
      } catch (err) {
        console.error('[useLiveQr][load] ERROR', { err, activityId });
        if (alive) setState((s) => ({ ...s, status: 'error' }));
        timer = setTimeout(load, 5000); // keep a live screen going through short network drops
      }
    };
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, [activityId, enabled]);

  return state;
}
