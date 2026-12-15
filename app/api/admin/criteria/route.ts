// app/api/admin/criteria/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { getRequiredHours, Required } from '@/lib/requirements';

const LEVELS = ['P', 'Q'] as const;
const KEYS = ['group1', 'group2', 'group3'] as const;
const isHours = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1000;

// PUT { P: {group1, group2, group3}, Q: {...} } -> saves both level groups
export async function PUT(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  console.log('[AdminCriteria][PUT] START', { body });
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: 'ไม่มีสิทธิ์เข้าถึง' }, { status: 403 });

  for (const level of LEVELS) {
    if (!KEYS.every((k) => isHours(body?.[level]?.[k]))) {
      return NextResponse.json({ error: 'ชั่วโมงต้องเป็นจำนวนเต็ม 0-1000' }, { status: 400 });
    }
  }

  try {
    await prisma.$transaction(
      LEVELS.map((level) => {
        const r: Required = body[level];
        const data = { centralMin: r.group1, facultyMin: r.group2, freeMin: r.group3, updatedBy: session.user.id };
        return prisma.hourCriteria.upsert({ where: { levelGroup: level }, create: { levelGroup: level, ...data }, update: data });
      }),
    );
    const criteria = await getRequiredHours();
    console.log('[AdminCriteria][PUT] END', { criteria, by: session.user.id });
    return NextResponse.json({ criteria });
  } catch (error) {
    console.error('[AdminCriteria][PUT] ERROR', { error, body });
    return NextResponse.json({ error: 'บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
