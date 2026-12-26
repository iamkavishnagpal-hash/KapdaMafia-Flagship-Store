import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/bella-os/auth';
import { AuthorizationError } from '@/lib/bella-os/rbac';
import { createExpense, listExpenses, type PaymentMethod } from '@/lib/bella-os/g3-engine';
import { handleBellaApiError } from '@/lib/bella-os/http';

export async function GET() {
  try {
    const session = await requirePermission('reports:read');
    const data = await listExpenses(session);
    return NextResponse.json(data);
  } catch (err) {
    return handleBellaApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission('accounting:read');
    if (session.role === 'auditor') {
      throw new AuthorizationError('Role "auditor" is read-only and cannot record expenses', 403);
    }
    const body = (await req.json().catch(() => null)) as {
      category?: string;
      vendor?: string;
      description?: string;
      amountPaise?: number;
      paymentMethod?: PaymentMethod;
    } | null;

    if (!body?.category || !body?.vendor || !Number.isSafeInteger(body.amountPaise) || !body.paymentMethod) {
      return NextResponse.json(
        { error: 'category, vendor, amountPaise (integer), and paymentMethod are required' },
        { status: 400 }
      );
    }

    const result = await createExpense(session, {
      category: body.category,
      vendor: body.vendor,
      description: body.description ?? '',
      amountPaise: body.amountPaise!,
      paymentMethod: body.paymentMethod,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleBellaApiError(err);
  }
}
