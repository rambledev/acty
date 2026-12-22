// app/api/admin/users/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { getAdminSession } from '@/lib/auth';
import { genPassword } from '@/lib/password';
import { staffSelect, parseUserInput } from '@/lib/staff';

const FORBIDDEN = { error: 'ไม่มีสิทธิ์เข้าถึง' };
const NOT_FOUND = { error: 'ไม่พบผู้ใช้' };

async function findUser(id: number) {
  return Number.isInteger(id)
    ? prisma.user.findUnique({ where: { id } })
    : null;
}

// PATCH - edit details, { approve: true|false } for a pending user, or { resetPassword: true } to issue a new password (returned once)
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const body = await request.json().catch(() => ({}));
  console.log('[AdminUser][PATCH] START', { id, resetPassword: !!body.resetPassword });
  const session = await getAdminSession();
  if (!session) return NextResponse.json(FORBIDDEN, { status: 403 });

  try {
    const existing = await findUser(id);
    if (!existing) return NextResponse.json(NOT_FOUND, { status: 404 });

    // Approve (grant the requested role) or reject (they choose again) a new user
    if (body.approve !== undefined) {
      if (existing.approved) return NextResponse.json({ error: 'ผู้ใช้นี้ได้รับการอนุมัติแล้ว' }, { status: 400 });
      if (body.approve && !existing.requestedRole) return NextResponse.json({ error: 'ผู้ใช้ยังไม่ได้เลือกบทบาท' }, { status: 400 });
      const user = await prisma.user.update({
        where: { id },
        data: body.approve ? { approved: true, role: existing.requestedRole!, requestedRole: null } : { requestedRole: null },
        select: staffSelect,
      });
      console.log('[AdminUser][PATCH] END approve', { id, approve: !!body.approve });
      return NextResponse.json({ user });
    }

    if (body.resetPassword) {
      // Only username accounts have a password; the rest log in with Google
      if (!existing.empCode) return NextResponse.json({ error: 'บัญชีนี้เข้าสู่ระบบด้วยอีเมล ไม่มีรหัสผ่าน' }, { status: 400 });
      const password = genPassword();
      await prisma.user.update({ where: { id }, data: { password: await bcrypt.hash(password, 10) } });
      console.log('[AdminUser][PATCH] END password reset', { id });
      return NextResponse.json({ password });
    }

    const parsed = await parseUserInput(body, id);
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
    // An admin cannot demote themselves and lose access mid-session
    if (id === session.user.id && parsed.data.role !== 'ADMIN') {
      return NextResponse.json({ error: 'ไม่สามารถลดสิทธิ์บัญชีของตัวเองได้' }, { status: 400 });
    }

    const user = await prisma.user.update({
      where: { id },
      data: parsed.data,
      select: staffSelect,
    });
    console.log('[AdminUser][PATCH] END', { id });
    return NextResponse.json({ user });
  } catch (error) {
    console.error('[AdminUser][PATCH] ERROR', { error, id });
    return NextResponse.json({ error: 'ไม่สามารถบันทึกได้ กรุณาลองใหม่อีกครั้ง' }, { status: 500 });
  }
}

// DELETE - remove a login account (a student record and its hours stay); their activities stay with no creator
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  console.log('[AdminUser][DELETE] START', { id });
  const session = await getAdminSession();
  if (!session) return NextResponse.json(FORBIDDEN, { status: 403 });
  if (id === session.user.id) {
    return NextResponse.json({ error: 'ไม่สามารถลบบัญชีของตัวเองได้' }, { status: 400 });
  }

  try {
    if (!(await findUser(id))) return NextResponse.json(NOT_FOUND, { status: 404 });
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
