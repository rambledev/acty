// app/api/auth/staff-login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/session';

const INVALID = 'รหัสผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';

export async function POST(request: NextRequest) {
  const { username, password } = await request.json().catch(() => ({}));
  console.log('[StaffLogin][POST] START', { username });

  try {
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      return NextResponse.json({ error: 'กรุณากรอกรหัสผู้ใช้และรหัสผ่าน' }, { status: 400 });
    }

    const user = await prisma.user.findFirst({ where: { empCode: username.trim().toLowerCase() } });
    if (!user?.password || !(await bcrypt.compare(password, user.password))) {
      console.log('[StaffLogin][POST] END invalid credentials', { username });
      return NextResponse.json({ error: INVALID }, { status: 401 });
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    // Same session shape as test-login so middleware and dashboards work unchanged
    const session = await encrypt({
      user: {
        id: user.id,
        username: user.empCode!,
        fullName: user.title ? `${user.title}${user.name}` : user.name,
        title: user.title,
        name: user.name,
        faculty: user.faculty,
        program: user.program,
        department: user.department,
        email: user.email,
        role: user.role,
      },
      expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdAt: new Date(),
    });

    const cookieStore = await cookies();
    cookieStore.set('session', session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60,
      path: '/',
    });

    console.log('[StaffLogin][POST] END', { userId: user.id, role: user.role });
    return NextResponse.json({ success: true, role: user.role });
  } catch (error) {
    console.error('[StaffLogin][POST] ERROR', { error, username });
    return NextResponse.json({ error: 'ระบบกำลังดำเนินการ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
