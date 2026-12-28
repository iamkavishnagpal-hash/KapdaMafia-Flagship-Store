import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { getDailyClose, InvalidReportDate } from '@/lib/bella-os/daily-close';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET(request: NextRequest) {
  try {
    const session = await requirePermission('reports:read');
    const dates = request.nextUrl.searchParams.getAll('date');
    if (dates.length > 1) throw new InvalidReportDate();
    const report = await getDailyClose(session, dates[0]);
    return NextResponse.json(report, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return handleBellaApiError(error);
  }
}
