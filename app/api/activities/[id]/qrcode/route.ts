// app/api/activities/[id]/qrcode/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { currentToken } from '@/lib/qr-token';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Students must never get the code: they could forward it to friends who did not attend
    const session = await getSession();
    if (!session || session.user.role === 'STUDENT') {
      return NextResponse.json({ error: 'ไม่มีสิทธิ์ดู QR Code' }, { status: 403 });
    }
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const qrCode = await prisma.qRCode.findFirst({
      where: { activityId },
      select: {
        id: true,
        code: true,
        maxUses: true,
        currentUses: true,
        expiredAt: true,
        createdAt: true,
        radiusM: true,
        rotateSec: true,
      },
    });

    if (!qrCode) {
      return NextResponse.json(
        { error: 'ไม่พบ QR Code ของกิจกรรมนี้' },
        { status: 404 }
      );
    }

    // Rotating QR: scanCode carries the current token; clients refresh after nextInSec
    const live = qrCode.rotateSec ? currentToken(qrCode.code, qrCode.rotateSec) : null;
    return NextResponse.json({
      qrCode: { ...qrCode, scanCode: live ? `${qrCode.code}.${live.token}` : qrCode.code, nextInSec: live?.nextInSec ?? null },
    });
  } catch (error) {
    console.error('Error fetching QR code:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาด' },
      { status: 500 }
    );
  }
}