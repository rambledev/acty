// Activities created by the logged-in staff member (real data)
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import CreatedActivities from './CreatedActivities';
import { realHistory } from '@/lib/test-students';

export const dynamic = 'force-dynamic';

const GROUP_LABEL = { CENTRAL: 'ส่วนกลาง', FACULTY: 'คณะ', FREE: 'เสรี' } as const;

export default async function EmployeeHistoryPage() {
  const session = await getSession();
  if (!session || session.user.role !== 'EMPLOYEE') redirect('/login');
  console.log('[EmployeeHistoryPage] START', { userId: session.user.id });

  const activities = await prisma.activity.findMany({
    where: { createdById: session.user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, name: true, group: true, hours: true, startDate: true, createdAt: true, _count: { select: { activityHistories: { where: realHistory } } } },
  });
  console.log('[EmployeeHistoryPage] END', { count: activities.length });

  return (
    <CreatedActivities
      items={activities.map((a) => ({
        id: String(a.id),
        name: a.name,
        type: GROUP_LABEL[a.group],
        hours: a.hours,
        date: (a.startDate ?? a.createdAt).toISOString(),
        participants: a._count.activityHistories,
      }))}
    />
  );
}
