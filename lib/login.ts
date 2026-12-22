// lib/login.ts
import type { NextResponse } from 'next/server';
import type { User } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { encrypt } from '@/lib/session';

const MAX_AGE = 7 * 24 * 60 * 60;

const HOME: Record<User['role'] | 'PENDING', string> = {
  PENDING: '/pending',
  ADMIN: '/admin/dashboard',
  EMPLOYEE: '/emp/dashboard',
  STUDENT: '/student/dashboard',
  EXECUTIVE: '/exec/dashboard',
};
export const homeFor = (role: User['role'] | 'PENDING') => HOME[role];
// Role the session carries: an unapproved user has none
export const sessionRole = (user: Pick<User, 'role' | 'approved'>) => (user.approved ? user.role : 'PENDING' as const);

// Only same-site relative paths, never "//host" or absolute URLs
export const safeRedirect = (path: string | null | undefined) =>
  path && path.startsWith('/') && !path.startsWith('//') && !path.startsWith('/\\') ? path : null;

// Set the `session` cookie on `res`; same shape for every login method so middleware and pages work unchanged
export async function startSession(user: User, res: NextResponse) {
  console.log('[Login][startSession] START', { userId: user.id, role: user.role });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  const session = await encrypt({
    user: {
      id: user.id,
      username: user.empCode ?? user.stdCode ?? user.email.split('@')[0],
      fullName: user.title ? `${user.title}${user.name}` : user.name,
      title: user.title,
      name: user.name,
      faculty: user.faculty,
      program: user.program,
      department: user.department,
      email: user.email,
      role: sessionRole(user),
    },
    expires: new Date(Date.now() + MAX_AGE * 1000),
    createdAt: new Date(),
  });
  res.cookies.set('session', session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: MAX_AGE,
    path: '/',
  });
  console.log('[Login][startSession] END', { userId: user.id });
  return res;
}
