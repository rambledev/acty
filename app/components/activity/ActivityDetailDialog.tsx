'use client';

import { useEffect, useState } from 'react';
import { X, Download, Loader2, Users, Maximize } from 'lucide-react';
import FullscreenQr from './FullscreenQr';
import { radiusLabel } from '@/lib/geo';
import { useLiveQr } from '@/lib/use-live-qr';
import { scanBlockReason } from '@/lib/qr-status';
import { ParticipantsList } from './ParticipantsDialog';

interface Detail {
  name: string;
  description: string | null;
  group: 'CENTRAL' | 'FACULTY' | 'FREE';
  hours: number;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  organizer: string | null;
  createdBy: { name: string } | null;
  _count: { activityHistories: number };
}

const GROUP = { CENTRAL: 'ส่วนกลาง', FACULTY: 'คณะ', FREE: 'เสรี' } as const;
const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric' }) : '-';

// Activity details, scan totals and its QR code (with download) for any role
// showParticipants: list who scanned (code, name, time) inside this dialog, for the activity's creator or ADMIN
export default function ActivityDetailDialog({ activityId, onClose, onParticipants, hideQr, showParticipants }: {
  activityId: number | string;
  showParticipants?: boolean;
  hideQr?: boolean; // students: the API refuses them the code anyway
  onClose: () => void;
  onParticipants?: () => void;
}) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const { qr, image: qrImage, status: qrStatus } = useLiveQr(activityId, !hideQr);
  const [fullscreen, setFullscreen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      console.log('[ActivityDetailDialog][load] START', { activityId });
      try {
        const aRes = await fetch(`/api/activities/${activityId}`);
        const a = await aRes.json();
        if (process.env.NODE_ENV === 'development') {
          console.group('[DEV] API Response');
          console.log('URL:', `/api/activities/${activityId}`);
          console.log('Response:', a);
          console.groupEnd();
        }
        if (!aRes.ok) throw new Error(`activity API ${aRes.status}`);
        setDetail(a);
        console.log('[ActivityDetailDialog][load] END');
      } catch (err) {
        console.error('[ActivityDetailDialog][load] ERROR', { err, activityId });
        setError('ไม่พบข้อมูลกิจกรรม กรุณาลองใหม่อีกครั้ง');
      }
    };
    load();
  }, [activityId]);

  const download = () => {
    const link = document.createElement('a');
    link.download = `qr-${detail?.name ?? activityId}.png`;
    link.href = qrImage;
    link.click();
  };

  const expired = qr?.expiredAt && new Date(qr.expiredAt) < new Date();
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-gray-500 shrink-0">{label}</span>
      <span className="font-medium text-gray-900 text-right">{value}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="รายละเอียดกิจกรรม" className={`bg-white rounded-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl ${showParticipants ? 'max-w-6xl' : 'max-w-md'}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b border-gray-100 sticky top-0 bg-white">
          <h2 className="text-lg font-bold text-gray-900">รายละเอียดกิจกรรม</h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg" aria-label="ปิด">
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {error ? (
          <p className="p-6 text-center text-gray-600">{error}</p>
        ) : !detail ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-8 h-8 text-green-600 animate-spin" /></div>
        ) : (
          <div className={showParticipants ? 'md:grid md:grid-cols-[360px_1fr] md:divide-x divide-gray-100' : ''}>
          <div className="p-5 space-y-5">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{detail.name}</h3>
              {detail.description && <p className="text-sm text-gray-600 mt-1 whitespace-pre-line">{detail.description}</p>}
            </div>

            <div className="space-y-2">
              {row('ประเภท', GROUP[detail.group])}
              {row('ชั่วโมง', `${detail.hours} ชม.`)}
              {row('วันที่', detail.endDate && detail.endDate !== detail.startDate ? `${fmt(detail.startDate)} – ${fmt(detail.endDate)}` : fmt(detail.startDate))}
              {detail.location && row('สถานที่', detail.location)}
              {detail.organizer && row('ผู้จัด', detail.organizer)}
              {detail.createdBy && row('สร้างโดย', detail.createdBy.name)}
            </div>

            <div className={`grid gap-3 ${hideQr ? 'grid-cols-1' : 'grid-cols-2'}`}>
              <div className="rounded-xl bg-green-50 p-3 text-center">
                <div className="text-2xl font-bold text-green-700">{detail._count.activityHistories.toLocaleString('th-TH')}</div>
                <div className="text-xs text-gray-600">นักศึกษาที่เข้าร่วม (คน)</div>
              </div>
              {!hideQr && <div className="rounded-xl bg-gray-50 p-3 text-center">
                <div className="text-2xl font-bold text-gray-800">{qr ? qr.currentUses.toLocaleString('th-TH') : '-'}</div>
                <div className="text-xs text-gray-600">ยอดสแกน QR{qr ? ` / ${qr.maxUses.toLocaleString('th-TH')}` : ''}</div>
              </div>}
            </div>
            {onParticipants && (
              <button onClick={onParticipants} className="w-full flex items-center justify-center gap-2 border border-green-600 text-green-700 py-2 rounded-xl hover:bg-green-50 text-sm font-medium">
                <Users className="w-4 h-4" /> ดูรายชื่อผู้เข้าร่วม
              </button>
            )}

            {hideQr ? null : qr ? (
              <div className="flex flex-col items-center border-t border-gray-100 pt-5">
                {qrImage
                  ? <img src={qrImage} alt={`QR Code ${detail.name}`} className="w-56 h-56 rounded-lg" />
                  : <div className="w-56 h-56 bg-gray-100 rounded-lg" />}
                <div className="w-full mt-3 space-y-1">
                  {row('สถานะ', (() => { const b = scanBlockReason(qr); return <span className={b ? 'text-red-600' : 'text-green-700'}>{b ? `สแกนไม่ได้ · ${b}` : 'สแกนได้'}</span>; })())}
                  {row('รูปแบบ', qr.rotateSec ? `ป้องกัน · เปลี่ยนทุก ${qr.rotateSec} วินาที` : 'ปกติ')}
                  {row('พื้นที่สแกน', qr.radiusM ? `รัศมี ${radiusLabel(qr.radiusM)}` : 'ไม่จำกัด')}
                  {qr.expiredAt && row('หมดอายุ', <span className={expired ? 'text-red-600' : ''}>{fmt(qr.expiredAt)}</span>)}
                </div>
                {qr.rotateSec ? (
                  <>
                    <button onClick={() => setFullscreen(true)} disabled={!qrImage} className="mt-4 w-full flex items-center justify-center gap-2 bg-green-600 text-white py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50 text-sm font-medium">
                      <Maximize className="w-4 h-4" /> แสดง QR Code เต็มจอ
                    </button>
                    <p className="mt-2 text-xs text-center text-gray-600">QR แบบป้องกันเปลี่ยนเองอัตโนมัติ จึงดาวน์โหลดไม่ได้ ให้แสดงเต็มจอบนจอหรือโปรเจกเตอร์ที่หน้างาน</p>
                  </>
                ) : (
                  <button onClick={download} disabled={!qrImage} className="mt-4 w-full flex items-center justify-center gap-2 bg-green-600 text-white py-2.5 rounded-xl hover:bg-green-700 disabled:opacity-50 text-sm font-medium">
                    <Download className="w-4 h-4" /> ดาวน์โหลด QR Code
                  </button>
                )}
              </div>
            ) : qrStatus === 'none' ? (
              <p className="text-sm text-center text-gray-500 border-t border-gray-100 pt-5">กิจกรรมนี้ยังไม่มี QR Code</p>
            ) : (
              <div className="border-t border-gray-100 pt-5 flex justify-center"><Loader2 className="w-6 h-6 text-gray-400 animate-spin" /></div>
            )}
          </div>
          {showParticipants && (
            <section className="p-5 border-t md:border-t-0 border-gray-100 min-w-0" aria-labelledby="scan-list-title">
              <h3 id="scan-list-title" className="font-semibold text-gray-900 mb-3">
                รายชื่อนักศึกษาที่สแกน ({detail._count.activityHistories.toLocaleString('th-TH')} คน)
              </h3>
              <ParticipantsList activityId={activityId} />
            </section>
          )}
          </div>
        )}
      </div>
      {fullscreen && qr && detail && <FullscreenQr activityName={detail.name} qr={qr} image={qrImage} onClose={() => setFullscreen(false)} />}
    </div>
  );
}
