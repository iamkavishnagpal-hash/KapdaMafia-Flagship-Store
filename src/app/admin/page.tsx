import AdminShell from '@/components/admin/AdminShell';
import { getAdminSession } from '@/lib/os-db/auth';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Kapda Mafia OS | Admin, POS & GST Billing',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const session = await getAdminSession();
  return <AdminShell initialAuthenticated={Boolean(session)} />;
}
