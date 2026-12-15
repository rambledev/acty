import { prisma } from '@/lib/prisma';

export type Required = { group1: number; group2: number; group3: number };
export type RequiredByLevel = { P: Required; Q: Required };

// Legacy system values (category_tb), used until an admin saves criteria.
// Students with no level group are treated as regular (P).
export const DEFAULT_REQUIRED_HOURS: RequiredByLevel = {
  P: { group1: 72, group2: 72, group3: 36 },
  Q: { group1: 36, group2: 36, group3: 18 },
};

export async function getRequiredHours(): Promise<RequiredByLevel> {
  console.log('[Requirements][getRequiredHours] START');
  const rows = await prisma.hourCriteria.findMany();
  const result = { ...DEFAULT_REQUIRED_HOURS };
  for (const r of rows) {
    if (r.levelGroup === 'P' || r.levelGroup === 'Q') {
      result[r.levelGroup] = { group1: r.centralMin, group2: r.facultyMin, group3: r.freeMin };
    }
  }
  console.log('[Requirements][getRequiredHours] END', result);
  return result;
}

export const requiredHoursFor = (all: RequiredByLevel, levelGroup: string | null | undefined) =>
  levelGroup === 'Q' ? all.Q : all.P;
