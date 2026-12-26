import { NextResponse } from 'next/server';
import { checkoutConfig, hash, readBody, record, rpc, sameOrigin, token, uuid } from '@/lib/commerce/checkout-server';
export const dynamic = 'force-dynamic';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function GET() {
  const config = checkoutConfig();
  return reply(config ? { enabled: true, shippingPaise: config.shipping, methods: ['cod'] } : { enabled: false });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = checkoutConfig();
  if (!config) return reply({ error: 'Checkout unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || !uuid(body.key) || !token(body.trackingToken) || !Array.isArray(body.items) ||
    body.items.length < 1 || body.items.length > 50 || !record(body.address) ||
    !Number.isSafeInteger(body.expectedPaise) || (body.expectedPaise as number) < 0) return reply({ error: 'Invalid request' }, 400);
  const items: { variantId: string; quantity: number }[] = [];
  for (const item of body.items) {
    if (!record(item) || !uuid(item.variantId) || !Number.isInteger(item.quantity) ||
      (item.quantity as number) < 1 || (item.quantity as number) > 20) return reply({ error: 'Invalid items' }, 400);
    items.push({ variantId: item.variantId, quantity: item.quantity as number });
  }
  items.sort((a,b) => a.variantId.localeCompare(b.variantId));
  if (new Set(items.map(i => i.variantId)).size !== items.length) return reply({ error: 'Duplicate items' }, 400);
  const address: Record<string,string> = {};
  for (const field of ['name','phone','line1','city','state','pincode']) {
    const value = body.address[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 200) return reply({ error: 'Invalid address' }, 400);
    address[field] = value.trim();
  }
  if (!/^[1-9][0-9]{5}$/.test(address.pincode) || !/^[+]?[0-9 ()-]{10,18}$/.test(address.phone)) return reply({ error: 'Invalid phone or PIN code' }, 400);
  const requestHash = hash(JSON.stringify({ items, address, location: config.location, shipping: config.shipping, expected: body.expectedPaise }));
  const result = await rpc('commerce_checkout_cod_v1', {
    p_key: body.key, p_request_hash: requestHash, p_tracking_hash: hash(body.trackingToken),
    p_location: config.location, p_items: items, p_address: address, p_shipping: config.shipping,
    p_minutes: config.minutes, p_expected: body.expectedPaise
  });
  if (!result.ok) {
    if (/STOCK_UNAVAILABLE|PRICE_CHANGED|IDEMPOTENCY_CONFLICT/.test(result.error))
      return reply({ error: result.error.match(/STOCK_UNAVAILABLE|PRICE_CHANGED|IDEMPOTENCY_CONFLICT/)?.[0] }, 409);
    return reply({ error: 'Checkout unavailable' }, 503);
  }
  return reply({ data: result.data }, 201);
}
