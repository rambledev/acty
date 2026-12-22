// app/api/activities/[id]/participants/route.ts
// GET -> students who joined this activity, with scan time (creator of the activity, ADMIN or EXECUTIVE)
// ?faculty=&program= narrows the list for report views; a faculty executive is always limited to their faculty
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getSession, getReportScope } from '@/lib/auth';
import { NO_FACULTY, NO_PROGRAM } from '@/lib/report-sql';

// Same matching as the report SQL: the "(ไม่ระบุ...)" label means an empty column
const match = (col: 'faculty' | 'program', value: string, none: string): Prisma.StudentWhereInput =>
  value === none ? { OR: [{ [col]: null }, { [col]: '' }] } : { [col]: value };

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const activityId = parseInt(id, 10);
  const { searchParams } = new URL(request.url);
  let faculty = searchParams.get('faculty');
  const program = searchParams.get('program');
  console.log('[ActivityParticipants][GET] START', { activityId, faculty, program });

  const session = await getSession();
  if (!session) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 });
  if (!Number.isInteger(activityId)) return NextResponse.json({ error: 'ไม่พบกิจกรรม' }, { status: 404 });

  try {
    const activity = await prisma.activity.findUnique({
      where: { id: activityId },
      select: { id: true, name: true, createdById: true },
    });
    if (!activity) return NextResponse.json({ error: 'ไม่พบกิจกรรม' }, { status: 404 });
    const scope = session.user.role === 'EXECUTIVE' ? await getReportScope() : null;
    if (activity.createdById !== session.user.id && session.user.role !== 'ADMIN' && !scope) {
      return NextResponse.json({ error: 'คุณไม่มีสิทธิ์ดูรายชื่อของกิจกรรมนี้' }, { status: 403 });
    }
    if (scope?.faculty) faculty = scope.faculty;

    const and: Prisma.StudentWhereInput[] = []; // the demo student is listed too (remove with the demo cleanup)
    if (faculty) and.push(match('faculty', faculty, NO_FACULTY));
    if (faculty && program) and.push(match('program', program, NO_PROGRAM));
    const student: Prisma.StudentWhereInput = { AND: and };
    const histories = await prisma.activityHistory.findMany({
      where: { activityId, student },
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
