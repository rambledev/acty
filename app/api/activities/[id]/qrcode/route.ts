// app/api/activities/[id]/qrcode/route.ts
// GET: the activity's QR (staff only). PATCH: change its settings (creator or ADMIN); the code itself stays.
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession, canSeeQr } from '@/lib/auth';
import { currentToken } from '@/lib/qr-token';
import { parseQrSettings } from '@/lib/qr-settings';

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    // Students must never get the code: they could forward it to friends who did not attend
    const session = await getSession();
    if (!session || !canSeeQr(session.user.role)) {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ดู QR Code' }, { status: 403 });
    }
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const qrCode = await prisma.qRCode.findFirst({
      where: { activityId },
      select: {
        id: true, code: true, maxUses: true, currentUses: true, expiredAt: true, createdAt: true, isActive: true,
        radiusM: true, rotateSec: true, centerLat: true, centerLng: true,
        activity: { select: { status: true } },
      },
    });

    if (!qrCode) {
      return NextResponse.json({ error: 'ไม่พบ QR Code ของกิจกรรมนี้' }, { status: 404 });
    }

    // Rotating QR: scanCode carries the current token; clients refresh after nextInSec
    const { activity, ...qr } = qrCode;
    const live = qr.rotateSec ? currentToken(qr.code, qr.rotateSec) : null;
    return NextResponse.json({
      qrCode: {
        ...qr,
        activityStatus: activity.status,
        scanCode: live ? `${qr.code}.${live.token}` : qr.code,
        nextInSec: live?.nextInSec ?? null,
      },
    });
  } catch (error) {
    console.error('[ActivityQr][GET] ERROR', { error });
    return NextResponse.json({ error: 'ไม่สามารถโหลด QR Code ได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const activityId = parseInt(id, 10);
  console.log('[ActivityQr][PATCH] START', { activityId });
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });

    const qr = await prisma.qRCode.findFirst({ where: { activityId }, select: { id: true, activity: { select: { createdById: true } } } });
    if (!qr) return NextResponse.json({ error: 'ไม่พบ QR Code ของกิจกรรมนี้' }, { status: 404 });
    if (session.user.role !== 'ADMIN' && !(session.user.role === 'EMPLOYEE' && qr.activity.createdById === session.user.id)) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์แก้ไข QR Code ของกิจกรรมนี้' }, { status: 403 });
    }

    const parsed = parseQrSettings(await request.json());
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });

    const updated = await prisma.qRCode.update({ where: { id: qr.id }, data: parsed.data, select: { id: true, maxUses: true, radiusM: true, rotateSec: true, expiredAt: true } });
    console.log('[ActivityQr][PATCH] END', updated);
    return NextResponse.json({ success: true, qrCode: updated });
  } catch (error) {
    console.error('[ActivityQr][PATCH] ERROR', { error, activityId });
    return NextResponse.json({ error: 'บันทึกการตั้งค่า QR Code ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
