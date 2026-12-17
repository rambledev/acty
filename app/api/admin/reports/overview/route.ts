// app/api/admin/reports/overview/route.ts
// Executive dashboard data for the whole university, one faculty, or one program
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getReportScope } from '@/lib/auth';
import { getRequiredHours } from '@/lib/requirements';
import { passedSql, FACULTY, PROGRAM, TOTAL, Filter, whereSql } from '@/lib/report-sql';

type Kpi = {
  students: number; active: number; passed: number;
  central: number; faculty: number; free: number; avg_total: number;
};

// GET ?faculty=&program=  (faculty is forced to the executive's own faculty when scoped)
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const filter: Filter = { faculty: searchParams.get('faculty'), program: searchParams.get('program') };
  console.log('[ReportsOverview][GET] START', filter);
  const scope = await getReportScope();
  if (!scope) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
  if (scope.faculty) filter.faculty = scope.faculty;
  if (filter.program && !filter.faculty) return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });

  try {
    const R = await getRequiredHours();
    const PASSED = passedSql(R);
    const where = whereSql(filter, PASSED);
    // History queries join tb_student so the same student filter applies (whereSql columns are tb_student-only)

    const [kpiRows, breakdown, monthly, activities, activityRows] = await Promise.all([
      prisma.$queryRaw<Kpi[]>`
        SELECT count(*)::int AS students,
               count(*) FILTER (WHERE ${TOTAL} > 0)::int AS active,
               count(*) FILTER (WHERE ${PASSED})::int AS passed,
               coalesce(sum("centralHours"), 0)::int AS central,
               coalesce(sum("facultyHours"), 0)::int AS faculty,
               coalesce(sum("freeHours"), 0)::int AS free,
               coalesce(round(avg(${TOTAL}), 1), 0)::float AS avg_total
        FROM tb_student ${where}`,
      // Per faculty, or per program inside one faculty; none at program level
      filter.program
        ? Promise.resolve([])
        : prisma.$queryRaw<{ name: string; students: number; active: number; passed: number; avg_hours: number }[]>`
            SELECT ${filter.faculty ? PROGRAM : FACULTY} AS name,
                   count(*)::int AS students,
                   count(*) FILTER (WHERE ${TOTAL} > 0)::int AS active,
                   count(*) FILTER (WHERE ${PASSED})::int AS passed,
                   coalesce(round(avg(${TOTAL})), 0)::int AS avg_hours
            FROM tb_student ${where} GROUP BY 1 ORDER BY students DESC`,
      // Last 12 months, Bangkok time (scannedAt is stored as UTC)
      prisma.$queryRaw<{ month: string; scans: number; students: number }[]>`
        SELECT to_char(date_trunc('month', h."scannedAt" + interval '7 hours'), 'YYYY-MM') AS month,
               count(*)::int AS scans, count(DISTINCT h."studentId")::int AS students
        FROM activity_histories h JOIN tb_student s ON s.id = h."studentId" ${where}
          AND h."scannedAt" + interval '7 hours' >= date_trunc('month', now() AT TIME ZONE 'Asia/Bangkok') - interval '11 months'
        GROUP BY 1 ORDER BY 1`,
      // Every activity with participants in scope, most joined first
      prisma.$queryRaw<{ id: number; name: string; group: string; start: string | null; participants: number }[]>`
        SELECT a.id, a.name, a."group"::text AS "group", a."startDate" AS start, count(*)::int AS participants
        FROM activity_histories h JOIN tb_student s ON s.id = h."studentId"
          JOIN activities a ON a.id = h."activityId" ${where}
        GROUP BY a.id ORDER BY participants DESC, a.id DESC`,
      prisma.$queryRaw<{ activities: number; scans: number }[]>`
        SELECT count(DISTINCT h."activityId")::int AS activities, count(*)::int AS scans
        FROM activity_histories h JOIN tb_student s ON s.id = h."studentId" ${where}`,
    ]);

    const result = {
      scope: scope.faculty,
      criteria: R,
      kpi: { ...kpiRows[0], ...activityRows[0] },
      breakdown,
      monthly,
      activities,
    };
    console.log('[ReportsOverview][GET] END', { kpi: result.kpi, breakdown: breakdown.length });
    return NextResponse.json(result);
  } catch (error) {
    console.error('[ReportsOverview][GET] ERROR', { error, ...filter });
    return NextResponse.json({ error: 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
