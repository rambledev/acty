// app/api/admin/users/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { genPassword } from '@/lib/password';
import { staffSelect, parseUserInput } from '@/lib/staff';

const FORBIDDEN = { error: 'ไม่มีสิทธิ์เข้าถึง' };

// GET - list all user accounts
// shortcut: no paging; add it if student accounts grow into the tens of thousands
export async function GET() {
  console.log('[AdminUsers][GET] START');
  if (!(await getAdminSession())) return NextResponse.json(FORBIDDEN, { status: 403 });
  try {
    const users = await prisma.user.findMany({
      select: staffSelect,
      orderBy: [{ empCode: 'asc' }, { id: 'asc' }],
    });
    console.log('[AdminUsers][GET] END', { count: users.length });
    return NextResponse.json(users);
  } catch (error) {
    console.error('[AdminUsers][GET] ERROR', { error });
    return NextResponse.json({ error: 'ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}

// POST - create an account of any role.
// With a username (empCode) a password is generated and returned once; otherwise the user logs in with Google.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  console.log('[AdminUsers][POST] START', { empCode: body.empCode, role: body.role, email: body.email });
  if (!(await getAdminSession())) return NextResponse.json(FORBIDDEN, { status: 403 });

  try {
    const parsed = await parseUserInput(body, null);
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    const password = parsed.data.empCode ? genPassword() : null;
    const user = await prisma.user.create({
      data: { ...parsed.data, password: password && (await bcrypt.hash(password, 10)) },
      select: staffSelect,
    });
    console.log('[AdminUsers][POST] END', { id: user.id, role: user.role });
    return NextResponse.json({ user, password }, { status: 201 });
  } catch (error) {
    console.error('[AdminUsers][POST] ERROR', { error, empCode: body.empCode, email: body.email });
    return NextResponse.json({ error: 'ไม่สามารถสร้างผู้ใช้ได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
