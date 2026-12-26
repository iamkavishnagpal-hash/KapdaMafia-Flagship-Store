import { NextResponse } from 'next/server';
import { hash, readBody, record, rpc, sameOrigin, token, uuid } from '@/lib/commerce/checkout-server';

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  if (process.env.COMMERCE_CUSTOMER_REQUESTS_ENABLED !== 'true') return reply({ error: 'Requests unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || !uuid(body.orderId) || !token(body.trackingToken)) return reply({ error: 'Invalid reference' }, 400);
  const reference = { p_order: body.orderId, p_hash: hash(body.trackingToken) };
  if (body.action === 'options') {
    const result = await rpc('commerce_request_options_v1', reference);
    if (!result.ok) return reply({ error: 'Requests unavailable' }, 503);
    if (!result.data) return reply({ error: 'Order not found' }, 404);
    return reply({ data: result.data });
  }
  if (body.action !== 'submit' || !uuid(body.itemId) || !uuid(body.requestKey) ||
    (body.kind !== 'return' && body.kind !== 'exchange') ||
    !Number.isSafeInteger(body.quantity) || Number(body.quantity) < 1 || Number(body.quantity) > 20 ||
    typeof body.reason !== 'string' || body.reason.trim().length < 10 || body.reason.trim().length > 1000)
    return reply({ error: 'Invalid request' }, 400);
  const result = await rpc('commerce_customer_request_v1', { ...reference, p_item: body.itemId,
    p_key: body.requestKey, p_kind: body.kind, p_quantity: body.quantity, p_reason: body.reason.trim() });
  if (!result.ok) {
    if (result.error === 'ORDER_NOT_FOUND') return reply({ error: 'Order not found' }, 404);
    if (['NOT_ELIGIBLE','QUANTITY_UNAVAILABLE','REQUEST_CONFLICT'].includes(result.error))
      return reply({ error: result.error }, 409);
    if (result.error === 'INVALID_REQUEST') return reply({ error: 'Invalid request' }, 400);
    return reply({ error: 'Requests unavailable' }, 503);
  }
  return reply({ data: result.data }, 201);
}
