import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import {
  createPurchaseOrder,
  listPurchaseOrders,
  receivePurchaseOrderGrn,
} from '@/lib/bella-os/g6-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('inventory:read');
    const purchaseOrders = await listPurchaseOrders(session);
    return NextResponse.json({ purchaseOrders });
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('inventory:adjust');
    const body = (await req.json().catch(() => null)) as {
      action?: 'CREATE' | 'RECEIVE_GRN';
      poId?: string;
      supplierName?: string;
      supplierPhone?: string;
      lines?: Array<{ variantId: string; qty: number; unitCostPaise?: number }>;
    } | null;

    if (body?.action === 'RECEIVE_GRN') {
      if (!body.poId) {
        return NextResponse.json({ error: 'poId is required' }, { status: 400 });
      }
      const res = await receivePurchaseOrderGrn(session, body.poId);
      return NextResponse.json(res);
    }

    const res = await createPurchaseOrder(session, {
      supplierName: body?.supplierName ?? '',
      supplierPhone: body?.supplierPhone,
      lines: body?.lines ?? [],
    });
    return NextResponse.json(res, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
