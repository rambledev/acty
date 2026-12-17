// Executive dashboard: university executives see everything, faculty executives only their faculty
import { redirect } from 'next/navigation';
import { getReportScope } from '@/lib/auth';
import ExecDashboard from './ExecDashboard';

export const dynamic = 'force-dynamic';

export default async function ExecDashboardPage() {
  const scope = await getReportScope();
  console.log('[ExecDashboardPage] scope', { faculty: scope?.faculty });
  if (!scope || scope.session.user.role !== 'EXECUTIVE') redirect('/login');
  return <ExecDashboard scopeFaculty={scope.faculty} />;
}
