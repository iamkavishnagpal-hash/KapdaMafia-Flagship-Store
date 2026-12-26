import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { createQuote, type QuoteRequestLine } from '@/lib/bella-os/engine';
import type { SupplyType } from '@/lib/bella-os/money';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('pos:quote');
    const body = (await req.json().catch(() => null)) as {
      lines?: QuoteRequestLine[];
      supplyType?: SupplyType;
    } | null;

    if (!body?.lines || !Array.isArray(body.lines) || body.lines.length === 0) {
      return NextResponse.json({ error: 'lines array is required' }, { status: 400 });
    }

    const quote = await createQuote(session, {
      lines: body.lines,
      supplyType: body.supplyType === 'INTER_STATE' ? 'INTER_STATE' : 'INTRA_STATE',
    });
    return NextResponse.json(quote);
  } catch (err) {
    return handleBellaApiError(err);
  }
}
