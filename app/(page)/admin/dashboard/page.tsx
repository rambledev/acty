// app/admin/dashboard/page.tsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CalendarCheck, Users, BarChart3, GraduationCap, ClipboardList, UserCog, ScanLine } from 'lucide-react';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import WelcomeBanner from '@/app/components/WelcomeBanner';
import { getRequiredHours } from '@/lib/requirements';
import CriteriaEditor from './CriteriaEditor';
import { realStudent, realHistory } from '@/lib/test-students';

export const dynamic = 'force-dynamic';

async function getStats() {
  console.log('[AdminDashboard][getStats] START');
  // Today in Bangkok, as a UTC instant
  const today = new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' }) + 'T00:00:00+07:00');
  const [students, activities, activeActivities, staff, scansToday] = await Promise.all([
    prisma.student.count({ where: realStudent }),
    prisma.activity.count(),
    prisma.activity.count({ where: { status: 'ACTIVE' } }),
    prisma.user.count({ where: { role: { in: ['ADMIN', 'EMPLOYEE'] } } }),
    prisma.activityHistory.count({ where: { scannedAt: { gte: today }, ...realHistory } }),
  ]);
  const stats = { students, activities, activeActivities, staff, scansToday };
  console.log('[AdminDashboard][getStats] END', stats);
  return stats;
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const session = await getSession();
  // Shared with /exec/dashboard: executives get a read-only view
  if (!session || (session.user.role !== 'ADMIN' && session.user.role !== 'EXECUTIVE')) redirect('/login');
  const isAdmin = session.user.role === 'ADMIN';

  const { user } = session;
  const showWelcome = (await searchParams).welcome === '1';
  const [stats, criteria] = await Promise.all([getStats(), getRequiredHours()]);
  const fmt = (n: number) => n.toLocaleString('th-TH');

  const cards = [
    { label: 'นักศึกษา', value: fmt(stats.students), sub: 'คนทั้งหมด', Icon: GraduationCap },
    { label: 'กิจกรรม', value: fmt(stats.activities), sub: `เปิดอยู่ ${fmt(stats.activeActivities)} กิจกรรม`, Icon: ClipboardList },
    { label: 'เจ้าหน้าที่', value: fmt(stats.staff), sub: 'บัญชีทั้งหมด', Icon: UserCog },
    { label: 'การสแกนวันนี้', value: fmt(stats.scansToday), sub: 'ครั้ง', Icon: ScanLine },
  ];

  const menus = isAdmin
    ? [
        { label: 'จัดการกิจกรรม', sub: 'สร้าง แก้ไข เปิด/ปิด QR', href: '/admin/activity', Icon: CalendarCheck },
        { label: 'จัดการผู้ใช้', sub: 'เพิ่ม แก้ไข ลบ รีเซ็ตรหัสผ่าน', href: '/admin/users', Icon: Users },
        { label: 'รายงาน', sub: 'สรุปผลตามคณะ ค้นหานักศึกษา', href: '/admin/reports', Icon: BarChart3 },
      ]
    : [{ label: 'รายงาน', sub: 'สรุปผลตามคณะ ค้นหานักศึกษา', href: '/exec/reports', Icon: BarChart3 }];

  return (
    <div className="p-6 space-y-6">
      {showWelcome && <WelcomeBanner name={user.fullName || user.name} color="red" />}

      <div>
        <h1 className="text-2xl font-bold text-gray-900">สวัสดี, {user.fullName}</h1>
        <p className="text-gray-600">{isAdmin ? 'ผู้ดูแลระบบ' : 'ผู้บริหาร'}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, sub, Icon }) => (
          <div key={label} className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-600">{label}</h2>
              <Icon className="w-5 h-5 text-gray-400" aria-hidden />
            </div>
            <p className="text-3xl font-bold text-gray-900">{value}</p>
            <p className="text-sm text-gray-500 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      <CriteriaEditor criteria={criteria} readOnly={!isAdmin} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {menus.map(({ label, sub, href, Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 p-4 bg-white rounded-xl border border-gray-200 hover:border-green-400 hover:bg-green-50 transition-colors">
            <div className="w-11 h-11 bg-green-100 rounded-lg flex items-center justify-center">
              <Icon className="w-5 h-5 text-green-700" aria-hidden />
            </div>
            <div>
              <p className="font-semibold text-gray-800">{label}</p>
              <p className="text-sm text-gray-500">{sub}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
