import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { hasPermission, AuthorizationError } from '@/lib/bella-os/rbac';
import { createCreditNote, listReturnsData, type CreditNoteLineInput, type PaymentMethod } from '@/lib/bella-os/g3-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('invoice:read');
    const data = await listReturnsData(session);
    return NextResponse.json(data);
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('returns:write');
    if (!hasPermission(session.role, 'pos:sell') && !hasPermission(session.role, 'inventory:adjust')) {
      throw new AuthorizationError(`Role "${session.role}" is not permitted to process returns`, 403);
    }
    const body = (await req.json().catch(() => null)) as {
      invoiceId?: string;
      lines?: CreditNoteLineInput[];
      reason?: string;
      refundMethod?: PaymentMethod;
    } | null;

    if (!body?.invoiceId || !Array.isArray(body.lines) || !body.reason || !body.refundMethod) {
      return NextResponse.json(
        { error: 'invoiceId, lines, reason, and refundMethod are required' },
        { status: 400 }
      );
    }

    const result = await createCreditNote(session, {
      invoiceId: body.invoiceId,
      lines: body.lines,
      reason: body.reason,
      refundMethod: body.refundMethod,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
