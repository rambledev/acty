// app/api/admin/users/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { genPassword } from '@/lib/password';
import { staffSelect } from '@/lib/staff';

const FORBIDDEN = { error: 'ไม่มีสิทธิ์เข้าถึง' };
const EMP_CODE = /^[a-z0-9][a-z0-9_-]{1,29}$/;

// GET - list staff accounts (ADMIN / EMPLOYEE / EXECUTIVE)
export async function GET() {
  console.log('[AdminUsers][GET] START');
  if (!(await getAdminSession())) return NextResponse.json(FORBIDDEN, { status: 403 });
  try {
    const users = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'EMPLOYEE', 'EXECUTIVE'] } },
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

// POST - create a staff account; the generated password is returned once
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  console.log('[AdminUsers][POST] START', { empCode: body.empCode, role: body.role });
  if (!(await getAdminSession())) return NextResponse.json(FORBIDDEN, { status: 403 });

  const empCode = String(body.empCode ?? '').trim().toLowerCase();
  const name = String(body.name ?? '').trim();
  const role = body.role === 'ADMIN' || body.role === 'EXECUTIVE' ? body.role : 'EMPLOYEE';
  if (!EMP_CODE.test(empCode)) {
    return NextResponse.json({ error: 'รหัสผู้ใช้ต้องเป็น a-z, 0-9, - หรือ _ ยาว 2-30 ตัวอักษร' }, { status: 400 });
  }
  if (!name) return NextResponse.json({ error: 'กรุณาระบุชื่อ' }, { status: 400 });

  try {
    if (await prisma.user.findFirst({ where: { empCode } })) {
      return NextResponse.json({ error: 'รหัสผู้ใช้นี้มีอยู่แล้ว' }, { status: 409 });
    }
    const email = String(body.email ?? '').trim().toLowerCase() || `${empCode}@acty.local`;
    if (await prisma.user.findUnique({ where: { email } })) {
      return NextResponse.json({ error: 'อีเมลนี้มีอยู่แล้ว' }, { status: 409 });
    }
    const password = genPassword();
    const user = await prisma.user.create({
      data: {
        empCode, email, name, role,
        title: String(body.title ?? '').trim() || null,
        faculty: String(body.faculty ?? '').trim() || null,
        department: String(body.department ?? '').trim() || null,
        password: await bcrypt.hash(password, 10),
      },
      select: staffSelect,
    });
    console.log('[AdminUsers][POST] END', { id: user.id, empCode });
    return NextResponse.json({ user, password }, { status: 201 });
  } catch (error) {
    console.error('[AdminUsers][POST] ERROR', { error, empCode });
    return NextResponse.json({ error: 'ไม่สามารถสร้างผู้ใช้ได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
