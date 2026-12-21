// "จัดการ QR": can students scan right now (and why not), on/off switch, and editable settings.
// Also creates the QR for older activities that have none.
'use client';

import { useEffect, useState } from 'react';
import { X, Loader2, CheckCircle2, XCircle, QrCode } from 'lucide-react';
import { useLiveQr } from '@/lib/use-live-qr';
import { scanBlockReason } from '@/lib/qr-status';
import QrSettingsFields, { defaultQrSettings, qrSettingsBody, qrSettingsFrom, qrSettingsReady, type QrSettings } from './QrSettingsFields';

export default function ManageQrDialog({ activity, onClose, onChanged }: {
  activity: { id: string | number; name: string };
  onClose: () => void;
  onChanged: () => void; // list refresh
}) {
  const { qr, status, reload } = useLiveQr(activity.id);
  const [settings, setSettings] = useState<QrSettings | null>(null);
  const [busy, setBusy] = useState<'' | 'save' | 'toggle'>('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  // Fill the form once, from the saved QR (or defaults when there is none yet)
  useEffect(() => {
    if (settings) return;
    if (qr) setSettings(qrSettingsFrom(qr));
    else if (status === 'none') setSettings(defaultQrSettings());
  }, [qr, status, settings]);

  const call = async (kind: 'save' | 'toggle', url: string, method: string, body: object) => {
    console.log('[ManageQrDialog][call] START', { kind, url });
    setBusy(kind);
    setError('');
    setSaved(false);
    try {
      const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (process.env.NODE_ENV === 'development') {
        console.group('[DEV] API Response');
        console.log('URL:', url);
        console.log('Response:', data);
        console.groupEnd();
      }
      if (!res.ok) throw new Error(data.error || 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      reload();
      onChanged();
      if (kind === 'save') setSaved(true);
      console.log('[ManageQrDialog][call] END', { kind });
    } catch (err) {
      console.error('[ManageQrDialog][call] ERROR', { err, kind });
      setError(err instanceof Error ? err.message : 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      setBusy('');
    }
  };

  const save = () => {
    if (!settings) return;
    if (qr) call('save', `/api/activities/${activity.id}/qrcode`, 'PATCH', qrSettingsBody(settings));
    else call('save', '/api/qr-codes/generate', 'POST', { activityId: activity.id, ...qrSettingsBody(settings) });
  };
  const toggle = () => qr && call('toggle', `/api/activities/${activity.id}/qrcode/toggle`, 'PATCH', { isActive: qr.isActive === false });

  const blocked = qr ? scanBlockReason(qr) : null;
  const on = qr?.isActive !== false;
  // A printed/downloaded fixed QR has no token, so it stops working once the QR becomes protected
  const becomingProtected = !!qr && !qr.rotateSec && !!settings?.area.rotateSec;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="manage-qr-title" className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 p-5 border-b border-gray-100 sticky top-0 bg-white z-10">
          <div>
            <h2 id="manage-qr-title" className="text-lg font-bold text-gray-900">จัดการ QR Code</h2>
            <p className="text-sm text-gray-600">{activity.name}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg" aria-label="ปิด"><X className="w-5 h-5 text-gray-500" /></button>
        </div>

        {!settings ? (
          status === 'error'
            ? <p className="p-10 text-center text-gray-600">ไม่สามารถโหลด QR Code ได้ กรุณาลองใหม่อีกครั้ง</p>
            : <div className="p-10 flex justify-center"><Loader2 className="w-8 h-8 text-green-600 animate-spin" /></div>
        ) : (
          <div className="p-5 space-y-5">
            {error && <p className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{error}</p>}

            {/* Scan status + on/off */}
            {qr ? (
              <section aria-label="สถานะการสแกน" className={`rounded-xl border p-4 ${blocked ? 'border-red-200 bg-red-50' : 'border-green-200 bg-green-50'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {blocked
                      ? <XCircle className="w-6 h-6 text-red-600 shrink-0" aria-hidden />
                      : <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0" aria-hidden />}
                    <div>
                      <p className={`font-semibold ${blocked ? 'text-red-800' : 'text-green-800'}`}>{blocked ? 'สแกนไม่ได้' : 'สแกนได้'}</p>
                      <p className="text-sm text-gray-700">{blocked ?? 'นักศึกษาสามารถสแกน QR Code นี้ได้ตอนนี้'}</p>
                      <p className="text-sm text-gray-600 mt-1">สแกนแล้ว {qr.currentUses.toLocaleString('th-TH')} / {qr.maxUses.toLocaleString('th-TH')} คน</p>
                    </div>
                  </div>
                  <button
                    type="button" role="switch" aria-checked={on} onClick={toggle} disabled={busy !== ''}
                    aria-label={on ? 'ปิดการสแกน' : 'เปิดการสแกน'}
                    className="flex items-center gap-2 shrink-0 disabled:opacity-50"
                  >
                    <span className="text-sm font-medium text-gray-800">{busy === 'toggle' ? 'กำลังบันทึก...' : on ? 'เปิดการสแกน' : 'ปิดการสแกน'}</span>
                    <span className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${on ? 'bg-green-600' : 'bg-gray-300'}`}>
                      <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </span>
                  </button>
                </div>
              </section>
            ) : (
              <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <QrCode className="w-5 h-5 shrink-0" aria-hidden /> กิจกรรมนี้ยังไม่มี QR Code ตั้งค่าด้านล่างแล้วกด &quot;สร้าง QR Code&quot;
              </p>
            )}

            {/* Settings */}
            <section aria-labelledby="qr-settings-title" className="space-y-3">
              <h3 id="qr-settings-title" className="font-semibold text-gray-900">การตั้งค่า QR Code</h3>
              <QrSettingsFields value={settings} onChange={(v) => { setSettings(v); setSaved(false); }} />
              {becomingProtected && (
                <p className="text-sm rounded-lg bg-amber-50 text-amber-900 p-3">เมื่อเปลี่ยนเป็นแบบป้องกัน QR Code ที่เคยพิมพ์หรือดาวน์โหลดไว้จะสแกนไม่ได้ ต้องแสดง QR Code บนจอแทน</p>
              )}
            </section>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
              {saved && <span className="text-sm text-green-700" role="status">บันทึกแล้ว</span>}
              <button type="button" onClick={onClose} className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-800">ปิด</button>
              <button
                type="button" onClick={save} disabled={busy !== '' || !qrSettingsReady(settings)}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {busy === 'save' && <Loader2 className="w-4 h-4 animate-spin" />}
                {qr ? 'บันทึกการตั้งค่า' : 'สร้าง QR Code'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
