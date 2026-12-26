import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { getDailyReport } from '@/lib/bella-os/engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('reports:read');
    const report = await getDailyReport(session);
    return NextResponse.json(report);
  } catch (err) {
    return handleBellaApiError(err);
  }
}
