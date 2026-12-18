// Activity history of the logged-in student (real data)
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import HistoryList from './HistoryList';

export const dynamic = 'force-dynamic';

const GROUP_LABEL = { CENTRAL: 'ส่วนกลาง', FACULTY: 'คณะ', FREE: 'เสรี' } as const;

export default async function StudentHistoryPage() {
  const session = await getSession();
  if (!session || session.user.role !== 'STUDENT') redirect('/login');
  console.log('[StudentHistoryPage] START', { userId: session.user.id });

  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { stdCode: true } });
  const histories = user?.stdCode
    ? await prisma.activityHistory.findMany({
        where: { student: { stdCode: user.stdCode } },
        orderBy: { scannedAt: 'desc' },
        select: { id: true, scannedAt: true, hoursEarned: true, activity: { select: { id: true, name: true, group: true } } },
      })
    : [];
  console.log('[StudentHistoryPage] END', { stdCode: user?.stdCode, count: histories.length });

  return (
    <HistoryList
      items={histories.map((h) => ({
        id: h.id,
        activityId: h.activity.id,
        name: h.activity.name,
        type: GROUP_LABEL[h.activity.group],
        hours: h.hoursEarned,
        scannedAt: h.scannedAt.toISOString(),
      }))}
    />
  );
}
