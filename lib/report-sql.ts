// SQL fragments shared by the report APIs (tb_student columns, unqualified)
import { Prisma } from '@prisma/client';
import { RequiredByLevel } from '@/lib/requirements';
import { TEST_STD_CODES } from '@/lib/test-students';

// "passed" per student, using the criteria of their level group
export const passedSql = (R: RequiredByLevel) => Prisma.sql`(CASE WHEN level_group = 'Q'
  THEN "centralHours" >= ${R.Q.group1} AND "facultyHours" >= ${R.Q.group2} AND "freeHours" >= ${R.Q.group3}
  ELSE "centralHours" >= ${R.P.group1} AND "facultyHours" >= ${R.P.group2} AND "freeHours" >= ${R.P.group3} END)`;

export const NO_FACULTY = '(ไม่ระบุคณะ)';
export const NO_PROGRAM = '(ไม่ระบุสาขา)';
export const FACULTY = Prisma.sql`coalesce(nullif(faculty, ''), ${NO_FACULTY})`;
export const PROGRAM = Prisma.sql`coalesce(nullif(program, ''), ${NO_PROGRAM})`;
export const TOTAL = Prisma.sql`("centralHours" + "facultyHours" + "freeHours")`;

export type Filter = { faculty: string | null; program: string | null; status?: string | null; q?: string | null; includeTest?: boolean };

export function whereSql({ faculty, program, status, q, includeTest }: Filter, PASSED: Prisma.Sql) {
  // never report test students (the lookup page may find one by its exact code, includeTest)
  const c: Prisma.Sql[] = includeTest ? [Prisma.sql`true`] : [Prisma.sql`std_code <> ALL(${TEST_STD_CODES})`];
  if (faculty) c.push(Prisma.sql`${FACULTY} = ${faculty}`);
  if (program) c.push(Prisma.sql`${PROGRAM} = ${program}`);
  // every word of the search must appear in the student code or the name
  for (const w of (q ?? '').trim().split(/\s+/).filter(Boolean)) {
    c.push(Prisma.sql`(std_code || ' ' || name) ILIKE ${'%' + w.replace(/[\\%_]/g, '\\$&') + '%'}`);
  }
  if (status === 'passed') c.push(PASSED);
  if (status === 'failed') c.push(Prisma.sql`NOT ${PASSED}`);
  return Prisma.sql`WHERE ${Prisma.join(c, ' AND ')}`;
}
