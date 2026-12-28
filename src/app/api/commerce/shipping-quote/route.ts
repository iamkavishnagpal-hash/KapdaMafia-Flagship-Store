import { NextResponse } from 'next/server';
import { checkoutConfig, readBody, record, sameOrigin } from '@/lib/commerce/checkout-server';
import { shippingForPin } from '@/lib/commerce/shipping-coverage';

export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = checkoutConfig();
  if (!config) return reply({ error: 'Shipping unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || typeof body.pincode !== 'string' || !/^[1-9][0-9]{5}$/.test(body.pincode))
    return reply({ error: 'Invalid PIN code' }, 400);
  const shipping = shippingForPin(config.serviceablePins, config.shipping, body.pincode);
  if (shipping === null) return reply({ error: 'PIN_NOT_SERVICEABLE' }, 422);
  return reply({ shippingPaise: shipping });
}
