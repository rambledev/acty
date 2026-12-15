// Fields returned for staff accounts by the admin user APIs (never the password hash)
export const staffSelect = {
  id: true, empCode: true, email: true, title: true, name: true, faculty: true,
  department: true, role: true, lastLoginAt: true, createdAt: true,
  _count: { select: { activities: true } },
} as const;
