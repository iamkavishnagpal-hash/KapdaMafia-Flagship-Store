import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { listAuditEvents } from '@/lib/bella-os/g6-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('audit:read');
    const events = await listAuditEvents(session);
    return NextResponse.json({ events, count: events.length });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
