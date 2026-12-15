// app/api/admin/reports/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { getRequiredHours, RequiredByLevel } from '@/lib/requirements';

// "passed" per student, using the criteria of their level group
const passedSql = (R: RequiredByLevel) => Prisma.sql`CASE WHEN level_group = 'Q'
  THEN "centralHours" >= ${R.Q.group1} AND "facultyHours" >= ${R.Q.group2} AND "freeHours" >= ${R.Q.group3}
  ELSE "centralHours" >= ${R.P.group1} AND "facultyHours" >= ${R.P.group2} AND "freeHours" >= ${R.P.group3} END`;

const NO_FACULTY = '(ไม่ระบุคณะ)';

// GET              -> JSON summary per faculty
// GET ?format=csv  -> every student's hours and pass status (optional &faculty=)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format');
  const faculty = searchParams.get('faculty');
  console.log('[AdminReports][GET] START', { format, faculty });
  if (!(await getAdminSession())) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });

  try {
    const R = await getRequiredHours();
    const PASSED = passedSql(R);
    if (format === 'csv') {
      const where = faculty
        ? Prisma.sql`WHERE coalesce(faculty, ${NO_FACULTY}) = ${faculty}`
        : Prisma.empty;
      const students = await prisma.$queryRaw<
        { std_code: string; title: string | null; name: string; faculty: string | null; program: string | null;
          level_group: string | null; c: number; f: number; r: number; passed: boolean }[]
      >`SELECT std_code, title, name, faculty, program, level_group,
               "centralHours" c, "facultyHours" f, "freeHours" r, ${PASSED} AS passed
        FROM tb_student ${where} ORDER BY faculty, std_code`;
      const rows = [
        ['รหัสนักศึกษา', 'ชื่อ-สกุล', 'คณะ', 'สาขา', 'กลุ่ม', 'ส่วนกลาง', 'คณะ', 'เสรี', 'รวม', 'ผลการประเมิน'],
        ...students.map((s) => [
          s.std_code, `${s.title ?? ''}${s.name}`, s.faculty, s.program,
          s.level_group === 'Q' ? 'เทียบโอน' : 'ปกติ', s.c, s.f, s.r, s.c + s.f + s.r, s.passed ? 'ผ่าน' : 'ไม่ผ่าน',
        ]),
      ];
      console.log('[AdminReports][GET] END csv', { count: students.length });
      return csvResponse(rows, 'student_hours_report.csv');
    }

    const byFaculty = await prisma.$queryRaw<
      { faculty: string; students: number; active: number; passed: number; avg_hours: number }[]
    >`SELECT coalesce(faculty, ${NO_FACULTY}) AS faculty,
             count(*)::int AS students,
             count(*) FILTER (WHERE "centralHours" + "facultyHours" + "freeHours" > 0)::int AS active,
             count(*) FILTER (WHERE ${PASSED})::int AS passed,
             coalesce(round(avg("centralHours" + "facultyHours" + "freeHours")), 0)::int AS avg_hours
      FROM tb_student GROUP BY 1 ORDER BY students DESC`;
    const total = byFaculty.reduce(
      (t, f) => ({ students: t.students + f.students, active: t.active + f.active, passed: t.passed + f.passed }),
      { students: 0, active: 0, passed: 0 },
    );
    console.log('[AdminReports][GET] END', { faculties: byFaculty.length, total });
    return NextResponse.json({ total, byFaculty, criteria: R });
  } catch (error) {
    console.error('[AdminReports][GET] ERROR', { error, format, faculty });
    return NextResponse.json({ error: 'ไม่สามารถสร้างรายงานได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
