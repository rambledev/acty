// lib/test-students.ts
// Student codes used only for testing the system: excluded from every report, count and participant list.
import type { Prisma } from '@prisma/client';

export const TEST_STD_CODES = ['553170010138'];

export const realStudent: Prisma.StudentWhereInput = { stdCode: { notIn: TEST_STD_CODES } };
export const realHistory: Prisma.ActivityHistoryWhereInput = { student: realStudent };
