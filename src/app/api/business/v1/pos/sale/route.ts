import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { postSale, type PaymentTenderInput, type QuoteRequestLine } from '@/lib/bella-os/engine';
import type { SupplyType } from '@/lib/bella-os/money';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('pos:sell');
    const body = (await req.json().catch(() => null)) as {
      idempotencyKey?: string;
      quoteId?: string;
      lines?: QuoteRequestLine[];
      supplyType?: SupplyType;
      customerName?: string;
      customerPhone?: string;
      payments?: PaymentTenderInput[];
    } | null;

    const headerKey = req.headers.get('idempotency-key') ?? undefined;
    const idempotencyKey = body?.idempotencyKey ?? headerKey ?? '';

    const receipt = await postSale(session, {
      idempotencyKey,
      quoteId: body?.quoteId,
      lines: body?.lines ?? [],
      supplyType: body?.supplyType === 'INTER_STATE' ? 'INTER_STATE' : 'INTRA_STATE',
      customerName: body?.customerName,
      customerPhone: body?.customerPhone,
      payments: body?.payments ?? [],
    });

    return NextResponse.json(receipt, { status: receipt.replayed ? 200 : 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
