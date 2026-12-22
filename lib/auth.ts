import { cookies } from 'next/headers';
import { decrypt, SessionData } from './session';

export async function getSession(): Promise<SessionData | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('session');

  if (!sessionCookie) {
    return null;
  }

  const sessionData = await decrypt(sessionCookie.value);

  if (!sessionData) {
    return null;
  }

  // ตรวจสอบว่า session หมดอายุหรือไม่
  if (new Date(sessionData.expires) < new Date()) {
    return null;
  }

  return sessionData;
}

export async function requireAuth(): Promise<SessionData> {
  const session = await getSession();

  if (!session) {
    throw new Error('Unauthorized');
  }

  return session;
}
// For admin-only API routes: null means respond 403
export async function getAdminSession(): Promise<SessionData | null> {
  const session = await getSession();
  return session?.user.role === 'ADMIN' ? session : null;
}

// Admin or executive (read-only reports)
export async function getReportSession(): Promise<SessionData | null> {
  const session = await getSession();
  return session?.user.role === 'ADMIN' || session?.user.role === 'EXECUTIVE' ? session : null;
}

// Report scope: faculty = null means the whole university.
// An EXECUTIVE with a faculty set sees only that faculty (leading "คณะ" dropped to match tb_student).
// Fails closed: a faculty that matches no students shows no data, never the whole university.
export async function getReportScope(): Promise<{ session: SessionData; faculty: string | null } | null> {
  const session = await getReportSession();
  if (!session) return null;
  const faculty = session.user.role === 'EXECUTIVE' ? session.user.faculty?.trim().replace(/^คณะ/, '') : '';
  return { session, faculty: faculty || null };
}

// Student lookup (search + detail): staff, executives and admins.
// A faculty executive is limited to their own faculty; fails closed like getReportScope.
export async function getStudentLookupScope(): Promise<{ session: SessionData; faculty: string | null } | null> {
  const session = await getSession();
  const role = session?.user.role;
  if (!session || (role !== 'ADMIN' && role !== 'EXECUTIVE' && role !== 'EMPLOYEE')) return null;
  const faculty = role === 'EXECUTIVE' ? session.user.faculty?.trim().replace(/^คณะ/, '') : '';
  return { session, faculty: faculty || null };
}

// Roles that may see QR codes. Students (forwarding risk) and PENDING users (no role yet) never do.
export const canSeeQr = (role?: string) => role === 'ADMIN' || role === 'EMPLOYEE' || role === 'EXECUTIVE';
