// app/api/students/lookup/route.ts
// Student lookup for staff, executives and admins.
// GET ?options=1                      -> faculty > program tree (within the caller's scope)
// GET ?q=&faculty=&program=&status=passed|failed         -> matching students (max LIMIT)
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getStudentLookupScope } from '@/lib/auth';
import { getRequiredHours } from '@/lib/requirements';
import { passedSql, FACULTY, PROGRAM, whereSql, Filter } from '@/lib/report-sql';

const LIMIT = 200;

export async function GET(request: NextRequest) {
  const sp = new URL(request.url).searchParams;
  const filter: Filter = {
    q: sp.get('q')?.slice(0, 100) ?? null,
    faculty: sp.get('faculty') || null,
    program: sp.get('program') || null,
    status: ['passed', 'failed'].includes(sp.get('status') ?? '') ? sp.get('status') : null,
  };
  console.log('[StudentLookup][GET] START', { options: sp.get('options'), ...filter });
  const scope = await getStudentLookupScope();
  if (!scope) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });
  filter.includeTest = true; // the demo student is searchable here; reports still hide it
  if (scope.faculty) filter.faculty = scope.faculty; // faculty executives only see their own faculty

  try {
    if (sp.get('options')) {
      const rows = await prisma.$queryRaw<{ faculty: string; program: string }[]>`
        SELECT DISTINCT ${FACULTY} AS faculty, ${PROGRAM} AS program FROM tb_student
        ${whereSql({ faculty: filter.faculty, program: null }, passedSql(await getRequiredHours()))}
        ORDER BY 1, 2`;
      const tree = new Map<string, string[]>();
      for (const r of rows) tree.set(r.faculty, [...(tree.get(r.faculty) ?? []), r.program]);
      console.log('[StudentLookup][GET] END options', { faculties: tree.size });
      return NextResponse.json({ faculties: [...tree].map(([name, programs]) => ({ name, programs })), scope: scope.faculty });
    }

    // Nothing chosen yet: do not dump the whole table
    if (!filter.q?.trim() && !filter.faculty && !filter.program && !filter.status) return NextResponse.json({ students: [], total: 0 });

    const PASSED = passedSql(await getRequiredHours());
    const where = whereSql(filter, PASSED);
    const [students, [{ n }]] = await Promise.all([
      prisma.$queryRaw<{ std_code: string; title: string | null; name: string; faculty: string; program: string; c: number; f: number; r: number; passed: boolean }[]>`
        SELECT std_code, title, name, ${FACULTY} AS faculty, ${PROGRAM} AS program,
               "centralHours" c, "facultyHours" f, "freeHours" r, ${PASSED} AS passed
        FROM tb_student ${where} ORDER BY 4, 5, std_code LIMIT ${LIMIT}`,
      prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n FROM tb_student ${where}`,
    ]);
    console.log('[StudentLookup][GET] END', { count: students.length, total: n });
    return NextResponse.json({ students, total: n });
  } catch (error) {
    console.error('[StudentLookup][GET] ERROR', { error, ...filter });
    return NextResponse.json({ error: 'ไม่สามารถค้นหาข้อมูลได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
