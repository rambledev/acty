// app/api/qr-codes/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/session';
import { randomBytes } from 'crypto';
import { RADIUS_OPTIONS, parsePosition } from '@/lib/geo';
import { ROTATE_OPTIONS } from '@/lib/qr-token';

export async function POST(request: NextRequest) {
  try {
    // ตรวจสอบ session
    const sessionCookie = request.cookies.get('session');
    if (!sessionCookie) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sessionData = await decrypt(sessionCookie.value);
    if (!sessionData) {
      return NextResponse.json({ error: 'Invalid session' }, { status: 401 });
    }

    const userRole = sessionData.user.role;
    if (userRole !== 'ADMIN' && userRole !== 'EMPLOYEE') {
      return NextResponse.json({ error: 'Permission denied' }, { status: 403 });
    }

    const body = await request.json();
    const { activityId, maxUses, expiredAt, radiusM, center, rotateSec } = body;
    console.log('[QRGenerate][POST] START', { activityId, maxUses, radiusM, rotateSec, hasCenter: !!center });

    if (!activityId) {
      return NextResponse.json({ error: 'กรุณาระบุกิจกรรม' }, { status: 400 });
    }
    // Scan area is optional; when set it needs one of the fixed radii and the creator's position
    const area = radiusM == null ? null : parsePosition(center);
    if (radiusM != null && (!RADIUS_OPTIONS.includes(radiusM) || !area)) {
      return NextResponse.json({ error: 'กรุณาเลือกรัศมีและระบุตำแหน่งจุดศูนย์กลาง' }, { status: 400 });
    }
    // Protected mode = rotating code + scan area
    if (rotateSec != null && (!ROTATE_OPTIONS.includes(rotateSec) || !area)) {
      return NextResponse.json({ error: 'แบบป้องกันต้องเลือกรัศมีและเวลาเปลี่ยน QR Code' }, { status: 400 });
    }

    // ตรวจสอบว่ากิจกรรมมีอยู่จริง
    const activity = await prisma.activity.findUnique({
      where: { id: Number(activityId) },
    });

    if (!activity) {
      return NextResponse.json({ error: 'ไม่พบกิจกรรม' }, { status: 404 });
    }

    // ตรวจสอบว่ากิจกรรมนี้มี QR Code อยู่แล้วหรือไม่ (1 กิจกรรม = 1 QR)
    const existingQR = await prisma.qRCode.findFirst({
      where: { activityId: Number(activityId) },
    });

    if (existingQR) {
      return NextResponse.json(
        { error: 'กิจกรรมนี้มี QR Code อยู่แล้ว' },
        { status: 400 }
      );
    }

    // สร้างรหัส QR Code แบบ unique
    const code = randomBytes(16).toString('hex');

    // สร้าง URL สำหรับ scan
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const scanUrl = `${baseUrl}/scan/${code}`;

    const qrCode = await prisma.qRCode.create({
      data: {
        code,
        activityId: Number(activityId),
        type: 'MULTI_USE',
        maxUses: maxUses || 50,
        currentUses: 0,
        isUsed: false,
        expiredAt: expiredAt ? new Date(expiredAt) : null,
        ...(area ? { centerLat: area.lat, centerLng: area.lng, radiusM } : {}),
        rotateSec: rotateSec ?? null,
      },
    });
    console.log('[QRGenerate][POST] END', { id: qrCode.id, radiusM: qrCode.radiusM, rotateSec: qrCode.rotateSec });

    return NextResponse.json({
      success: true,
      qrCode: {
        ...qrCode,
        url: scanUrl,
      },
    }, { status: 201 });
  } catch (error) {
    console.error('Error generating QR code:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการสร้าง QR Code' },
      { status: 500 }
    );
  }
}