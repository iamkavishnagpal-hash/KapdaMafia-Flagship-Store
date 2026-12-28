import { NextResponse } from 'next/server';
import { requirePermission } from '@/lib/os-db/api-guard';
import { logAudit } from '@/lib/os-db/audit';
import {
  createGiftCard,
  listAbandonedCheckouts,
  listDiscounts,
  listGiftCards,
  upsertDiscount,
} from '@/lib/os-db/repository';
import { getClientIp } from '@/lib/os-db/security';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requirePermission('discounts.manage', req);
  if ('response' in auth) return auth.response;

  const [discounts, giftCards, abandonedCheckouts] = await Promise.all([
    listDiscounts(),
    listGiftCards(),
    listAbandonedCheckouts(),
  ]);
  return NextResponse.json({ discounts, giftCards, abandonedCheckouts });
}

export async function POST(req: Request) {
  const auth = await requirePermission('discounts.manage', req);
  if ('response' in auth) return auth.response;

  try {
    const body = await req.json();
    if (body?.kind === 'gift_card') {
      const card = await createGiftCard(body);
      await logAudit({
        actor_email: auth.session.email,
        actor_role: auth.session.role,
        action: 'gift_card.create',
        resource: 'os_gift_cards',
        resource_id: card.code,
        details: { balance: card.initial_balance },
        ip_address: getClientIp(req),
      });
      return NextResponse.json({ giftCard: card });
    }

    if (!body?.code) {
      return NextResponse.json({ error: 'Discount code is required.' }, { status: 400 });
    }
    const discount = await upsertDiscount(body);
    await logAudit({
      actor_email: auth.session.email,
      actor_role: auth.session.role,
      action: 'discount.upsert',
      resource: 'os_discounts',
      resource_id: discount.code,
      details: { type: discount.type, value: discount.value, active: discount.active },
      ip_address: getClientIp(req),
    });
    return NextResponse.json({ discount });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to save discount/gift card' },
      { status: 500 }
    );
  }
}
