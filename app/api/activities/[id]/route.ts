// ===================================================
// app/api/activities/[id]/route.ts
// API สำหรับจัดการกิจกรรมเดี่ยว
// ===================================================
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { randomBytes } from 'crypto';
import { parseQrSettings } from '@/lib/qr-settings';
import { prisma } from '@/lib/prisma';
import { decrypt } from '@/lib/session';

// ฟังก์ชันตรวจสอบ session
async function getSession(request: NextRequest) {
  const sessionCookie = request.cookies.get('session');
  if (!sessionCookie) return null;
  return await decrypt(sessionCookie.value);
}

// ฟังก์ชันตรวจสอบสิทธิ์ (ผู้สร้างหรือ ADMIN)
async function checkPermission(request: NextRequest, activityId: number) {
  const sessionData = await getSession(request);
  if (!sessionData) {
    return { error: 'Unauthorized', status: 401 };
  }

  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
  });

  if (!activity) {
    return { error: 'ไม่พบกิจกรรม', status: 404 };
  }

  const userId = sessionData.user.id;
  const userRole = sessionData.user.role;

  // อนุญาตเฉพาะผู้สร้างหรือ ADMIN
  if (activity.createdById !== userId && userRole !== 'ADMIN') {
    return { error: 'คุณไม่มีสิทธิ์ดำเนินการกับกิจกรรมนี้', status: 403 };
  }

  return { activity, sessionData };
}

// Statements that take back the hours an activity gave (students' totals are stored, not derived)
function rollbackHours(activityId: number, group: 'CENTRAL' | 'FACULTY' | 'FREE') {
  const column = Prisma.raw(`"${{ CENTRAL: 'centralHours', FACULTY: 'facultyHours', FREE: 'freeHours' }[group]}"`);
  const given = Prisma.sql`SELECT "studentId", sum("hoursEarned")::int AS h FROM activity_histories WHERE "activityId" = ${activityId} GROUP BY 1`;
  return [
    prisma.$executeRaw`UPDATE tb_student s SET ${column} = GREATEST(0, s.${column} - x.h) FROM (${given}) x WHERE s.id = x."studentId"`,
    prisma.$executeRaw`UPDATE users u SET ${column} = GREATEST(0, u.${column} - x.h) FROM (${given}) x JOIN tb_student s ON s.id = x."studentId" WHERE u."stdCode" = s.std_code`,
  ];
}

// GET - ดึงข้อมูลกิจกรรมเดี่ยว
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
        _count: {
          select: {
            activityHistories: true,
            qrCodes: true,
          },
        },
      },
    });

    if (!activity) {
      return NextResponse.json(
        { error: 'Activity not found' },
        { status: 404 }
      );
    }

    const [qrCodesUsed, qrCodesUnused] = await Promise.all([
      prisma.qRCode.count({
        where: { activityId: activityId, isUsed: true },
      }),
      prisma.qRCode.count({
        where: { activityId: activityId, isUsed: false },
      }),
    ]);

    return NextResponse.json({
      ...activity,
      qrCodesUsed,
      qrCodesUnused,
    });
  } catch (error) {
    console.error('Error fetching activity:', error);
    return NextResponse.json(
      { error: 'Failed to fetch activity' },
      { status: 500 }
    );
  }
}

// PUT - แก้ไขข้อมูลกิจกรรมทั้งหมด (เฉพาะผู้สร้างหรือ ADMIN)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const permission = await checkPermission(request, activityId);
    if ('error' in permission) {
      return NextResponse.json(
        { error: permission.error },
        { status: permission.status }
      );
    }

    const body = await request.json();
    const { name, description, startDate, endDate, group, hours, location, organizer, status } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: 'กรุณาระบุชื่อกิจกรรม' },
        { status: 400 }
      );
    }

    // With `qr` the QR code is regenerated; scanMode says what happens to earlier scans
    const regenerate = body.qr !== undefined;
    const qr = regenerate ? parseQrSettings(body.qr) : null;
    if (qr && 'error' in qr) return NextResponse.json({ error: qr.error }, { status: 400 });
    const cancelScans = regenerate && body.scanMode === 'cancel';
    if (regenerate && !['cancel', 'keep'].includes(body.scanMode)) {
      return NextResponse.json({ error: 'กรุณาเลือกว่าจะดำเนินการกับการสแกนก่อนหน้านี้อย่างไร' }, { status: 400 });
    }

    // Hours already granted live in the students' totals, so a scanned activity keeps its group
    // (unless the earlier scans are cancelled)
    const newGroup = group || 'CENTRAL';
    if (!cancelScans && newGroup !== permission.activity.group && (await prisma.activityHistory.count({ where: { activityId } })) > 0) {
      return NextResponse.json({ error: 'กิจกรรมนี้มีผู้สแกนแล้ว ไม่สามารถเปลี่ยนประเภทกิจกรรมได้' }, { status: 400 });
    }

    const existingQr = regenerate ? await prisma.qRCode.findFirst({ where: { activityId }, orderBy: { id: 'asc' } }) : null;
    const qrData = qr && 'data' in qr
      ? { ...qr.data, code: randomBytes(16).toString('hex'), type: 'MULTI_USE' as const, currentUses: cancelScans ? 0 : existingQr?.currentUses ?? 0 }
      : null;

    const updateActivity = prisma.activity.update({
      where: { id: activityId },
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        group: group || 'CENTRAL',
        hours: parseInt(String(hours), 10) || 1,
        location: location?.trim() || null,
        organizer: organizer?.trim() || null,
        ...(status && { status }),
      },
      include: {
        createdBy: {
          select: { id: true, name: true },
        },
      },
    });

    // One transaction: cancel earlier scans (with their hours), save the activity, replace the QR code
    const rollback = cancelScans ? [...rollbackHours(activityId, permission.activity.group), prisma.activityHistory.deleteMany({ where: { activityId } })] : [];
    const qrOps = qrData
      ? [existingQr ? prisma.qRCode.update({ where: { id: existingQr.id }, data: qrData }) : prisma.qRCode.create({ data: { ...qrData, activityId } })]
      : [];
    const results = await prisma.$transaction([...rollback, updateActivity, ...qrOps]);
    const updated = results[rollback.length] as Awaited<typeof updateActivity>;
    console.log('[Activity][PUT] END', { activityId, regenerate, cancelScans });

    return NextResponse.json({
      success: true,
      activity: updated,
      message: 'แก้ไขกิจกรรมสำเร็จ',
    });
  } catch (error) {
    console.error('Error updating activity:', error);
    return NextResponse.json(
      { error: 'แก้ไขกิจกรรมไม่สำเร็จ' },
      { status: 500 }
    );
  }
}

// PATCH - อัปเดตบางฟิลด์ เช่น สถานะ (เฉพาะผู้สร้างหรือ ADMIN)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const permission = await checkPermission(request, activityId);
    if ('error' in permission) {
      return NextResponse.json(
        { error: permission.error },
        { status: permission.status }
      );
    }

    const body = await request.json();
    const { status } = body;

    if (!status) {
      return NextResponse.json(
        { error: 'Status is required' },
        { status: 400 }
      );
    }

    const activity = await prisma.activity.update({
      where: { id: activityId },
      data: { status },
    });

    return NextResponse.json({
      success: true,
      activity,
      message: 'อัปเดตสถานะกิจกรรมสำเร็จ',
    });
  } catch (error) {
    console.error('Error updating activity:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการอัปเดตกิจกรรม' },
      { status: 500 }
    );
  }
}

// DELETE - ลบกิจกรรม (เฉพาะผู้สร้างหรือ ADMIN)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const activityId = parseInt(id, 10);

    const permission = await checkPermission(request, activityId);
    if ('error' in permission) {
      return NextResponse.json(
        { error: permission.error },
        { status: permission.status }
      );
    }

    // Take back the hours this activity gave (students' totals are stored, not derived), then delete it
    await prisma.$transaction([
      ...rollbackHours(activityId, permission.activity.group),
      prisma.activity.delete({ where: { id: activityId } }),
    ]);
    console.log('[Activity][DELETE] END', { activityId, group: permission.activity.group });

    return NextResponse.json({
      success: true,
      message: 'ลบกิจกรรมสำเร็จ',
    });
  } catch (error) {
    console.error('Error deleting activity:', error);
    return NextResponse.json(
      { error: 'เกิดข้อผิดพลาดในการลบกิจกรรม' },
      { status: 500 }
    );
  }
}
