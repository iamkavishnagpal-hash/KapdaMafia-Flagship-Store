import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { recordOpeningOrAdjustStock } from '@/lib/bella-os/engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('inventory:adjust');
    const body = (await req.json().catch(() => null)) as {
      variantId?: string;
      qtyDelta?: number;
      reason?: string;
      movementType?: 'OPENING' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'DAMAGE';
    } | null;

    if (!body?.variantId || !Number.isSafeInteger(body.qtyDelta) || !body.movementType) {
      return NextResponse.json({ error: 'variantId, qtyDelta (integer), and movementType are required' }, { status: 400 });
    }

    const result = await recordOpeningOrAdjustStock(session, {
      variantId: body.variantId,
      qtyDelta: body.qtyDelta!,
      reason: body.reason ?? 'Manual stock adjustment',
      movementType: body.movementType,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
