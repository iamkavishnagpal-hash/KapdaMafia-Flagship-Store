import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { createInvoiceOrOrder, updateInvoiceOrOrder } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin('sales.create');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!Array.isArray(body?.lines) || body.lines.length === 0) {
      return NextResponse.json({ error: 'At least one billing line is required.' }, { status: 400 });
    }
    const invoice = await createInvoiceOrOrder({
      ...body,
      source: body.source || 'pos',
      created_by: auth.session.email,
    });
    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to create invoice' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('orders.update');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.id) {
      return NextResponse.json({ error: 'Invoice/Order id is required.' }, { status: 400 });
    }
    const invoice = await updateInvoiceOrOrder(body.id, body);
    if (!invoice) {
      return NextResponse.json({ error: 'Invoice not found.' }, { status: 404 });
    }
    return NextResponse.json({ invoice });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update order' },
      { status: 500 }
    );
  }
}
