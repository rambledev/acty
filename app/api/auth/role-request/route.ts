// app/api/auth/role-request/route.ts
// A signed-in user with no role yet (session role PENDING).
// GET  -> { state: 'choose' | 'waiting' } or, once an admin approved, { state: 'approved', home } with a fresh session
// POST -> { role: 'EMPLOYEE' | 'EXECUTIVE' } asks for that role
import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/auth';
import { startSession, homeFor, sessionRole } from '@/lib/login';

const REQUESTABLE = ['EMPLOYEE', 'EXECUTIVE'];

async function pendingUser() {
  const session = await getSession();
  return session?.user.role === 'PENDING' ? prisma.user.findUnique({ where: { id: session.user.id } }) : null;
}

export async function GET() {
  console.log('[RoleRequest][GET] START');
  const user = await pendingUser();
  if (!user) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, { status: 401 });
  if (user.approved) {
    const res = await startSession(user, NextResponse.json({ state: 'approved', home: homeFor(sessionRole(user)) }));
    console.log('[RoleRequest][GET] END approved', { userId: user.id, role: user.role });
    return res;
  }
  console.log('[RoleRequest][GET] END', { userId: user.id, requested: user.requestedRole });
  return NextResponse.json({ state: user.requestedRole ? 'waiting' : 'choose', requestedRole: user.requestedRole, name: user.name, email: user.email });
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  console.log('[RoleRequest][POST] START', { role: body.role });
  const user = await pendingUser();
  if (!user || user.approved) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบอีกครั้ง' }, { status: 401 });
  if (!REQUESTABLE.includes(body.role)) return NextResponse.json({ error: 'กรุณาเลือกบทบาท' }, { status: 400 });
  try {
    await prisma.user.update({ where: { id: user.id }, data: { requestedRole: body.role } });
    console.log('[RoleRequest][POST] END', { userId: user.id, role: body.role });
    return NextResponse.json({ state: 'waiting', requestedRole: body.role });
  } catch (error) {
    console.error('[RoleRequest][POST] ERROR', { error, userId: user.id });
    return NextResponse.json({ error: 'ไม่สามารถบันทึกได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
