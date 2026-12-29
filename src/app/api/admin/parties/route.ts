import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/os-db/api-guard';
import { findDuplicateParties, recordPayment, upsertParty } from '@/lib/os-db/repository';

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (!body?.name) {
      return NextResponse.json({ error: 'Party name is required.' }, { status: 400 });
    }
    if (!body.id && !body.allow_duplicate) {
      const duplicates = await findDuplicateParties({
        phone: body.phone,
        gstin: body.gstin,
        email: body.email,
      });
      if (duplicates.length > 0) {
        return NextResponse.json(
          {
            error: `Potential duplicate party found: ${duplicates[0].name} (${duplicates[0].phone || duplicates[0].gstin}). Pass allow_duplicate=true to create anyway.`,
            duplicates,
          },
          { status: 409 }
        );
      }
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
  const auth = await requireAdmin();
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
