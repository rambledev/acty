// app/api/admin/reports/students/[stdCode]/route.ts
// One student's hours and full activity history, for admin, executive and staff drill-down
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStudentLookupScope } from '@/lib/auth';
import { getRequiredHours, requiredHoursFor } from '@/lib/requirements';
import { TEST_STD_CODES } from '@/lib/test-students';

const NOT_FOUND = { error: 'ไม่พบข้อมูลนักศึกษา' };

export async function GET(_request: NextRequest, { params }: { params: Promise<{ stdCode: string }> }) {
  const { stdCode } = await params;
  console.log('[ReportStudent][GET] START', { stdCode });
  const scope = await getStudentLookupScope();
  if (!scope) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });

  try {
    const student = await prisma.student.findUnique({
      where: { stdCode },
      include: {
        histories: {
          select: {
            id: true, scannedAt: true, hoursEarned: true,
            activity: { select: { id: true, name: true, group: true } },
          },
          orderBy: { scannedAt: 'desc' },
        },
      },
    });
    // Out-of-scope and test students look the same as missing ones
    const faculty = student?.faculty?.trim() || null;
    if (!student || TEST_STD_CODES.includes(stdCode) || (scope.faculty && faculty !== scope.faculty)) {
      console.log('[ReportStudent][GET] END not found or out of scope', { stdCode, scope: scope.faculty });
      return NextResponse.json(NOT_FOUND, { status: 404 });
    }

    const required = requiredHoursFor(await getRequiredHours(), student.levelGroup);
    const hours = { group1: student.centralHours, group2: student.facultyHours, group3: student.freeHours };
    const result = {
      student: {
        stdCode: student.stdCode, title: student.title, name: student.name,
        faculty: student.faculty, program: student.program, levelGroup: student.levelGroup,
      },
      hours: { ...hours, total: hours.group1 + hours.group2 + hours.group3 },
      required,
      passed: hours.group1 >= required.group1 && hours.group2 >= required.group2 && hours.group3 >= required.group3,
      histories: student.histories.map((h) => ({
        id: h.id, activityId: h.activity.id, name: h.activity.name, group: h.activity.group,
        hours: h.hoursEarned, scannedAt: h.scannedAt,
      })),
    };
    console.log('[ReportStudent][GET] END', { stdCode, histories: result.histories.length });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[ReportStudent][GET] ERROR', { error, stdCode });
    return NextResponse.json({ error: 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
