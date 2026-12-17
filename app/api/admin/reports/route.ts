// app/api/admin/reports/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getReportScope } from '@/lib/auth';
import { csvResponse } from '@/lib/csv';
import { getRequiredHours } from '@/lib/requirements';
import { passedSql, FACULTY, PROGRAM, Filter, whereSql } from '@/lib/report-sql';

type StudentRow = {
  std_code: string; title: string | null; name: string; faculty: string; program: string;
  level_group: string | null; c: number; f: number; r: number; passed: boolean;
};

// GET                                          -> summary per faculty
// GET ?faculty=                                -> summary per program of that faculty
// GET ?faculty=&program=&status=all|passed|failed -> student list
// GET ?format=csv[&faculty=&program=&status=]  -> student list as CSV
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const format = searchParams.get('format');
  const filter: Filter = {
    faculty: searchParams.get('faculty'),
    program: searchParams.get('program'),
    status: searchParams.get('status'),
  };
  console.log('[AdminReports][GET] START', { format, ...filter });
  const scope = await getReportScope();
  if (!scope) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
  if (scope.faculty) filter.faculty = scope.faculty; // faculty executives only see their own faculty
  if (filter.status && !['all', 'passed', 'failed'].includes(filter.status)) {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  try {
    const R = await getRequiredHours();
    const PASSED = passedSql(R);
    const where = whereSql(filter, PASSED);

    if (format === 'csv' || filter.status) {
      const students = await prisma.$queryRaw<StudentRow[]>`
        SELECT std_code, title, name, ${FACULTY} AS faculty, ${PROGRAM} AS program, level_group,
               "centralHours" c, "facultyHours" f, "freeHours" r, ${PASSED} AS passed
        FROM tb_student ${where} ORDER BY 4, 5, std_code`;
      if (format !== 'csv') {
        console.log('[AdminReports][GET] END list', { count: students.length });
        return NextResponse.json({ students, criteria: R, scope: scope.faculty });
      }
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

    // Summary rows: per faculty, or per program within one faculty
    const groupBy = filter.faculty ? PROGRAM : FACULTY;
    const groups = await prisma.$queryRaw<
      { name: string; students: number; active: number; passed: number; avg_hours: number }[]
    >`SELECT ${groupBy} AS name,
             count(*)::int AS students,
             count(*) FILTER (WHERE "centralHours" + "facultyHours" + "freeHours" > 0)::int AS active,
             count(*) FILTER (WHERE ${PASSED})::int AS passed,
             coalesce(round(avg("centralHours" + "facultyHours" + "freeHours")), 0)::int AS avg_hours
      FROM tb_student ${where} GROUP BY 1 ORDER BY students DESC`;
    const total = groups.reduce(
      (t, g) => ({ students: t.students + g.students, active: t.active + g.active, passed: t.passed + g.passed }),
      { students: 0, active: 0, passed: 0 },
    );
    console.log('[AdminReports][GET] END', { groups: groups.length, total });
    return NextResponse.json({ total, groups, criteria: R, scope: scope.faculty });
  } catch (error) {
    console.error('[AdminReports][GET] ERROR', { error, format, ...filter });
    return NextResponse.json({ error: 'ไม่สามารถสร้างรายงานได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
