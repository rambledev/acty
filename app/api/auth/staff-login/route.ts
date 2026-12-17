// app/api/auth/staff-login/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { startSession } from '@/lib/login';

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

    console.log('[StaffLogin][POST] END', { userId: user.id, role: user.role });
    return startSession(user, NextResponse.json({ success: true, role: user.role }));
  } catch (error) {
    console.error('[StaffLogin][POST] ERROR', { error, username });
    return NextResponse.json({ error: 'ระบบกำลังดำเนินการ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
