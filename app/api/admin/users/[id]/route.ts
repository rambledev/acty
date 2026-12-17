// app/api/admin/users/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { genPassword } from '@/lib/password';
import { staffSelect } from '@/lib/staff';

const FORBIDDEN = { error: 'ไม่มีสิทธิ์เข้าถึง' };
const NOT_FOUND = { error: 'ไม่พบผู้ใช้' };

async function findStaff(id: number) {
  return Number.isInteger(id)
    ? prisma.user.findFirst({ where: { id, role: { in: ['ADMIN', 'EMPLOYEE', 'EXECUTIVE'] } } })
    : null;
}

// PATCH - edit details, or { resetPassword: true } to issue a new password (returned once)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const body = await request.json().catch(() => ({}));
  console.log('[AdminUser][PATCH] START', { id, resetPassword: !!body.resetPassword });
  const session = await getAdminSession();
  if (!session) return NextResponse.json(FORBIDDEN, { status: 403 });

  try {
    if (!(await findStaff(id))) return NextResponse.json(NOT_FOUND, { status: 404 });

    if (body.resetPassword) {
      const password = genPassword();
      await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 10) } });
      console.log('[AdminUser][PATCH] END password reset', { id });
      return NextResponse.json({ password });
    }

    const name = String(body.name ?? '').trim();
    if (!name) return NextResponse.json({ error: 'กรุณาระบุชื่อ' }, { status: 400 });
    const role = body.role === 'ADMIN' || body.role === 'EXECUTIVE' ? body.role : 'EMPLOYEE';
    // An admin cannot demote themselves and lose access mid-session
    if (id === session.user.id && role !== 'ADMIN') {
      return NextResponse.json({ error: 'ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id },
      data: {
        name, role,
        title: String(body.title ?? '').trim() || null,
        faculty: String(body.faculty ?? '').trim() || null,
        department: String(body.department ?? '').trim() || null,
      },
      select: staffSelect,
    });
    console.log('[AdminUser][PATCH] END', { id });
    return NextResponse.json({ user });
  } catch (error) {
    console.error('[AdminUser][PATCH] ERROR', { error, id });
    return NextResponse.json({ error: 'ไม่สามารถบันทึกได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}

// DELETE - remove a staff account; their activities stay (createdBy becomes empty)
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  console.log('[AdminUser][DELETE] START', { id });
  const session = await getAdminSession();
  if (!session) return NextResponse.json(FORBIDDEN, { status: 403 });
  if (id === session.user.id) {
    return NextResponse.json({ error: 'ไม่สามารถลบบัญชีของตัวเองได้' }, { status: 400 });
  }

  try {
    if (!(await findStaff(id))) return NextResponse.json(NOT_FOUND, { status: 404 });
    await prisma.$transaction([
      prisma.activity.updateMany({ where: { createdById: id }, data: { createdById: null } }),
      prisma.user.delete({ where: { id } }),
    ]);
    console.log('[AdminUser][DELETE] END', { id });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[AdminUser][DELETE] ERROR', { error, id });
    return NextResponse.json({ error: 'ไม่สามารถลบผู้ใช้ได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}
