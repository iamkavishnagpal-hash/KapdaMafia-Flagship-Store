import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { recordPayment, upsertParty } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin('parties.write');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name) {
      return NextResponse.json({ error: 'Party name is required.' }, { status: 400 });
    }
    const party = await upsertParty(body);
    return NextResponse.json({ party });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save party' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin('payments.record');
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.amount || Number(body.amount) <= 0) {
      return NextResponse.json({ error: 'Valid payment amount is required.' }, { status: 400 });
    }
    const payment = await recordPayment(body);
    return NextResponse.json({ payment });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to record payment' },
      { status: 500 }
    );
  }
}
