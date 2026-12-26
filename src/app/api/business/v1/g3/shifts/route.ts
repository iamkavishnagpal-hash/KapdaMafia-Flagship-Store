import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { closeShift, listShifts, openShift } from '@/lib/bella-os/g3-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('pos:sell');
    const data = await listShifts(session);
    return NextResponse.json(data);
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('pos:sell');
    const body = (await req.json().catch(() => null)) as {
      action?: 'OPEN' | 'CLOSE';
      openingCashPaise?: number;
      shiftId?: string;
      countedCashPaise?: number;
      varianceReason?: string;
    } | null;

    if (body?.action === 'OPEN') {
      if (!Number.isSafeInteger(body.openingCashPaise)) {
        return NextResponse.json({ error: 'openingCashPaise (integer) is required' }, { status: 400 });
      }
      const result = await openShift(session, body.openingCashPaise!);
      return NextResponse.json(result, { status: 201 });
    }

    if (body?.action === 'CLOSE') {
      if (!body.shiftId || !Number.isSafeInteger(body.countedCashPaise)) {
        return NextResponse.json({ error: 'shiftId and countedCashPaise (integer) are required' }, { status: 400 });
      }
      const result = await closeShift(session, {
        shiftId: body.shiftId,
        countedCashPaise: body.countedCashPaise!,
        varianceReason: body.varianceReason,
      });
      return NextResponse.json(result, { status: 200 });
    }

    return NextResponse.json({ error: 'action must be OPEN or CLOSE' }, { status: 400 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
