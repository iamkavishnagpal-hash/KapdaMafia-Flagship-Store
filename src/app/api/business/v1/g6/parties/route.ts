import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { listPartiesCrm } from '@/lib/bella-os/g6-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('invoice:read');
    const customers = await listPartiesCrm(session);
    return NextResponse.json({ customers, count: customers.length });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
