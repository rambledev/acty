// app/api/auth/test-login/route.ts
// Demo login for presenting the system: one fixed demo account per role, no password.
// shortcut: anyone can call this; remove or guard it before real users rely on the system.
import { NextRequest, NextResponse } from 'next/server';
import type { Prisma, User } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { startSession, homeFor, safeRedirect } from '@/lib/login';

// On for now so the system can be previewed; set NEXT_PUBLIC_DEMO_LOGIN=0 (or remove this) to switch it off.
// These accounts need no password.
const DEMO_ENABLED = process.env.NEXT_PUBLIC_DEMO_LOGIN !== '0';

// Demo key: a role, or EXECUTIVE_FACULTY (an executive scoped to one faculty)
type DemoRole = User['role'] | 'EXECUTIVE_FACULTY';

// Test student 553170010138 (copy of a random real student's history); logged in as-is, never overwritten
const DEMO_STUDENT_EMAIL = 'techo@rmu.ac.th';

const DEMO_USERS: Record<Exclude<DemoRole, 'STUDENT'>, Prisma.UserCreateInput> = {
  ADMIN: {
    role: 'ADMIN', email: 'admin@rmu.ac.th', name: 'ผู้ดูแลระบบ', title: 'นาย',
    faculty: 'สำนักงานอธิการบดี', department: 'ฝ่ายเทคโนโลยีสารสนเทศ',
  },
  EMPLOYEE: {
    role: 'EMPLOYEE', email: 'employee@rmu.ac.th', name: 'เจ้าหน้าที่คณะวิทยาศาสตร์และเทคโนโลยี (ทดลอง)', title: 'นาง',
    faculty: 'คณะวิทยาศาสตร์และเทคโนโลยี', department: 'สำนักงานคณบดี', empCode: 'demo-emp',
  },
  EXECUTIVE: {
    // No faculty = university level
    role: 'EXECUTIVE', email: 'executive@rmu.ac.th', name: 'ผู้บริหารมหาวิทยาลัย (ทดลอง)', title: 'รศ.ดร.',
    faculty: null, department: 'สำนักงานอธิการบดี',
  },
  EXECUTIVE_FACULTY: {
    role: 'EXECUTIVE', email: 'executive-sci@rmu.ac.th', name: 'คณบดีคณะวิทยาศาสตร์และเทคโนโลยี (ทดลอง)', title: 'ผศ.ดร.',
    faculty: 'คณะวิทยาศาสตร์และเทคโนโลยี', department: 'สำนักงานคณบดี',
  },
};

export async function POST(request: NextRequest) {
  if (!DEMO_ENABLED) return NextResponse.json({ error: 'ไม่พบหน้าที่ต้องการ' }, { status: 404 });
  const { role, redirect } = await request.json().catch(() => ({}));
  console.log('[TestLogin][POST] START', { role });
  if (typeof role !== 'string' || (role !== 'STUDENT' && !Object.hasOwn(DEMO_USERS, role))) {
    return NextResponse.json({ error: 'ข้อมูลไม่ถูกต้อง' }, { status: 400 });
  }

  const demoRole = role as DemoRole;
  try {
    const user = demoRole === 'STUDENT'
      ? await prisma.user.findUnique({ where: { email: DEMO_STUDENT_EMAIL } })
      : await prisma.user.upsert({
          where: { email: DEMO_USERS[demoRole].email },
          create: DEMO_USERS[demoRole],
          update: DEMO_USERS[demoRole],
        });
    if (!user) {
      console.error('[TestLogin][POST] ERROR demo student account missing', { email: DEMO_STUDENT_EMAIL });
      return NextResponse.json({ error: 'ไม่พบข้อมูลบัญชีทดลอง กรุณาติดต่อผู้ดูแลระบบ' }, { status: 500 });
    }

    const target = (role === 'STUDENT' && safeRedirect(redirect)) || homeFor(user.role);
    console.log('[TestLogin][POST] END', { userId: user.id, role, target });
    return startSession(user, NextResponse.json({ success: true, redirect: target }));
  } catch (error) {
    console.error('[TestLogin][POST] ERROR', { error, role });
    return NextResponse.json({ error: 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
