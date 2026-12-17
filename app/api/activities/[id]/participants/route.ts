// app/api/activities/[id]/participants/route.ts
// GET -> students who joined this activity, with scan time (creator of the activity or ADMIN only)
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { realHistory } from '@/lib/test-students';

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const activityId = parseInt(id, 10);
  console.log('[ActivityParticipants][GET] START', { activityId });

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
  if (!Number.isInteger(activityId)) return NextResponse.json({ error: 'ไม่พบกิจกรรม' }, { status: 404 });

  try {
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      select: { id: true, name: true, createdById: true },
    });
    if (!activity) return NextResponse.json({ error: 'ไม่พบกิจกรรม' }, { status: 404 });
    if (activity.createdById !== session.user.id && session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์ดูรายชื่อของกิจกรรมนี้' }, { status: 403 });
    }

    const histories = await prisma.activityHistory.findMany({
      where: { activityId, ...realHistory },
      orderBy: { scannedAt: 'asc' },
      select: {
        id: true, scannedAt: true, hoursEarned: true,
        student: { select: { stdCode: true, title: true, name: true, faculty: true, program: true } },
      },
    });
    const participants = histories.map((h) => ({
      id: h.id,
      scannedAt: h.scannedAt,
      hoursEarned: h.hoursEarned,
      ...h.student,
    }));

    console.log('[ActivityParticipants][GET] END', { activityId, count: participants.length });
    return NextResponse.json({ activity: { id: activity.id, name: activity.name }, participants });
  } catch (error) {
    console.error('[ActivityParticipants][GET] ERROR', { error, activityId });
    return NextResponse.json({ error: 'ไม่สามารถโหลดรายชื่อได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
