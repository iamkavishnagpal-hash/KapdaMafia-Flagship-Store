import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { createExpense, createPurchase } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin('purchases.write');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (body?.kind === 'expense') {
      if (!body.title || !body.amount) {
        return NextResponse.json({ error: 'Expense title and amount are required.' }, { status: 400 });
      }
      const expense = await createExpense(body);
      return NextResponse.json({ expense });
    }

    if (!body?.bill_no || !body?.supplier_name || !Array.isArray(body?.items) || body.items.length === 0) {
      return NextResponse.json({ error: 'Bill number, supplier, and items are required.' }, { status: 400 });
    }
    const purchase = await createPurchase(body);
    return NextResponse.json({ purchase });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save record' },
      { status: 500 }
    );
  }
}
