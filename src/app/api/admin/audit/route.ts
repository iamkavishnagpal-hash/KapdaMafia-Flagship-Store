import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { listAuditLogs } from '@/lib/os-db/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdmin(['owner', 'manager'], req);
  if ('response' in auth) return auth.response;

  const logs = await listAuditLogs(120);
  return NextResponse.json({ logs });
}
