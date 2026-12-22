// lib/google-oauth.ts
import type { NextRequest } from 'next/server';
import type { User } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export const GOOGLE_DOMAIN = 'rmu.ac.th';
export const STATE_COOKIE = 'oauth_state';

// Behind the Coolify proxy request.url is the container address, so production uses the public URL
export const redirectUri = (request: NextRequest) =>
  `${process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_APP_URL : request.nextUrl.origin}/api/auth/callback/google`;

export const loginErrorUrl = (request: NextRequest, code: string) =>
  new URL(`/login?error=${code}`, process.env.NODE_ENV === 'production' ? process.env.NEXT_PUBLIC_APP_URL : request.nextUrl.origin);

// Staff/admin/known student: by email. New student: email local part = student code in tb_student.
// Any other email becomes a pending user (approved = false) that must pick a role and wait for an admin.
export async function findOrCreateGoogleUser(
  email: string,
  claims: { sub: string; name?: string; picture?: string },
): Promise<User | null> {
  console.log('[GoogleOAuth][findOrCreateGoogleUser] START', { email });
  let user = await prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' } } });
  if (!user) {
    const stdCode = email.split('@')[0];
    const student = await prisma.student.findUnique({ where: { stdCode } });
    if (!student) {
      // Unknown email: no role until an admin approves the one they ask for on /pending
      const pending = await prisma.user.create({
        data: { email, role: 'STUDENT', approved: false, name: claims.name || email.split('@')[0], googleId: claims.sub, picture: claims.picture },
      });
      console.log('[GoogleOAuth][findOrCreateGoogleUser] END created pending user', { userId: pending.id });
      return pending;
    }
    user = await prisma.user.create({
      data: {
        email, role: 'STUDENT', stdCode, name: student.name || claims.name || stdCode,
        title: student.title, faculty: student.faculty, program: student.program,
        googleId: claims.sub, picture: claims.picture,
      },
    });
    console.log('[GoogleOAuth][findOrCreateGoogleUser] created student user', { userId: user.id, stdCode });
  } else if (!user.googleId || user.picture !== claims.picture) {
    user = await prisma.user.update({
      where: { id: user.id },
      data: { googleId: user.googleId ?? claims.sub, picture: claims.picture ?? user.picture },
    });
  }
  console.log('[GoogleOAuth][findOrCreateGoogleUser] END', { userId: user.id, role: user.role });
  return user;
}
