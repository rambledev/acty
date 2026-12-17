// app/api/activities/report/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { realHistory } from '@/lib/test-students';

const GROUP = { CENTRAL: 'ส่วนกลาง', FACULTY: 'คณะ', FREE: 'เสรี' } as const;
const STATUS = { ACTIVE: 'เปิด', INACTIVE: 'ปิด', CANCELLED: 'ยกเลิก' } as const;

// Activity summary CSV: ADMIN gets every activity, EMPLOYEE only their own
export async function GET() {
  const session = await getSession();
  console.log('[ActivityReport][GET] START', { userId: session?.user.id, role: session?.user.role });
  if (!session || !['ADMIN', 'EMPLOYEE'].includes(session.user.role)) {
    return NextResponse.json({ error: 'ไม่มีสิทธิ์ในการดาวน์โหลดรายงาน' }, { status: 403 });
  }

  try {
    const activities = await prisma.activity.findMany({
      where: session.user.role === 'ADMIN' ? {} : { createdById: session.user.id },
      include: { _count: { select: { activityHistories: { where: realHistory } } } },
      orderBy: { startDate: 'desc' },
    });
    const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');
    const rows = [
      ['รหัส', 'ชื่อกิจกรรม', 'ประเภท', 'ชั่วโมง', 'สถานะ', 'วันที่เริ่ม', 'วันที่สิ้นสุด', 'สถานที่', 'ผู้จัด', 'จำนวนผู้เข้าร่วม'],
      ...activities.map((a) => [
        a.id, a.name, GROUP[a.group], a.hours, STATUS[a.status], day(a.startDate), day(a.endDate),
        a.location, a.organizer, a._count.activityHistories,
      ]),
    ];
    console.log('[ActivityReport][GET] END', { count: activities.length });
    return csvResponse(rows, 'activities_report.csv');
  } catch (error) {
    console.error('[ActivityReport][GET] ERROR', { error, userId: session.user.id });
    return NextResponse.json({ error: 'ไม่สามารถสร้างรายงานได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
