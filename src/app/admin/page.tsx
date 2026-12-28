import AdminShell from '@/components/admin/AdminShell';
import { getAdminSession } from '@/lib/os-db/auth';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'BELLA Business OS | Kapda Mafia',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getAdminSession();
  return <AdminShell initialAuthenticated={Boolean(session)} />;
}
