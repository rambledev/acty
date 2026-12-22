// User account helpers for the admin user APIs
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/prisma';

// Fields returned by the admin user APIs (never the password hash)
export const staffSelect = {
  id: true, empCode: true, stdCode: true, email: true, title: true, name: true, faculty: true,
  program: true, department: true, role: true, approved: true, requestedRole: true, lastLoginAt: true, createdAt: true,
  _count: { select: { activities: true } },
} as const;

const ROLES: UserRole[] = ['ADMIN', 'EMPLOYEE', 'EXECUTIVE', 'STUDENT'];
const EMP_CODE = /^[a-z0-9][a-z0-9_-]{1,29}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type UserInput = {
  role: UserRole; name: string; title: string | null; email: string; empCode: string | null;
  stdCode: string | null; faculty: string | null; program: string | null; department: string | null;
};

const text = (v: unknown) => String(v ?? '').trim() || null;

// Validates a create/edit body. selfId = the user being edited (excluded from duplicate checks).
// Returns the data to save, or a Thai error message with its HTTP status.
export async function parseUserInput(
  body: Record<string, unknown>, selfId: number | null,
): Promise<{ data: UserInput } | { error: string; status: number }> {
  console.log('[Staff][parseUserInput] START', { selfId, role: body.role });
  const role = body.role as UserRole;
  if (!ROLES.includes(role)) return { error: 'กรุณาเลือกบทบาท', status: 400 };
  const name = text(body.name);
  if (!name) return { error: 'กรุณาระบุชื่อ', status: 400 };

  const empCode = text(body.empCode)?.toLowerCase() ?? null;
  if (empCode && !EMP_CODE.test(empCode)) {
    return { error: 'รหัสผู้ใช้ต้องเป็น a-z, 0-9, - หรือ _ ยาว 2-30 ตัวอักษร', status: 400 };
  }
  // No email: staff accounts get a placeholder (they log in with username/password)
  const email = text(body.email)?.toLowerCase() ?? (empCode ? `${empCode}@acty.local` : null);
  if (!email) return { error: 'กรุณาระบุอีเมล หรือรหัสผู้ใช้', status: 400 };
  if (!EMAIL.test(email)) return { error: 'รูปแบบอีเมลไม่ถูกต้อง', status: 400 };

  let { faculty, program } = { faculty: text(body.faculty), program: text(body.program) };
  const stdCode = role === 'STUDENT' ? text(body.stdCode) : null;
  if (role === 'STUDENT') {
    if (!stdCode) return { error: 'กรุณาระบุรหัสนักศึกษา', status: 400 };
    const student = await prisma.student.findUnique({ where: { stdCode } });
    if (!student) return { error: 'ไม่พบรหัสนักศึกษานี้ในระบบ', status: 400 };
    // Student accounts follow the student record
    faculty = student.faculty;
    program = student.program;
  }

  const notSelf = selfId ? { NOT: { id: selfId } } : {};
  const [emailTaken, empTaken, stdTaken] = await Promise.all([
    prisma.user.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, ...notSelf } }),
    empCode ? prisma.user.findFirst({ where: { empCode, ...notSelf } }) : null,
    stdCode ? prisma.user.findFirst({ where: { stdCode, ...notSelf } }) : null,
  ]);
  if (emailTaken) return { error: 'อีเมลนี้มีผู้ใช้แล้ว', status: 409 };
  if (empTaken) return { error: 'รหัสผู้ใช้นี้มีอยู่แล้ว', status: 409 };
  if (stdTaken) return { error: 'รหัสนักศึกษานี้มีบัญชีผู้ใช้แล้ว', status: 409 };

  const data: UserInput = {
    role, name, email, empCode, stdCode, faculty, program,
    title: text(body.title), department: text(body.department),
  };
  console.log('[Staff][parseUserInput] END', { selfId, role, email, empCode, stdCode });
  return { data };
}
