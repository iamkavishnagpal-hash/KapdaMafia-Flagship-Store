import { NextResponse } from 'next/server';
import { verifiedCustomer, customerAuthConfig } from '@/lib/commerce/customer-auth';
import { hash, readBody, record, rpc, sameOrigin, token, uuid } from '@/lib/commerce/checkout-server';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  if (!customerAuthConfig()) return reply({ error: 'Account unavailable' }, 503);
  const user = await verifiedCustomer(request);
  if (!user || !uuid(user.id)) return reply({ error: 'Sign in required' }, 401);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || typeof body.action !== 'string' ||
    !['read','profile','address_add','address_delete','wishlist_set','wishlist_merge','claim_order','orders_page'].includes(body.action))
    return reply({ error: 'Invalid request' }, 400);
  if (body.userId && body.userId !== user.id) return reply({ error: 'Account changed' }, 409);
  let data: unknown = body.data ?? {};
  if (body.action === 'claim_order') {
    if (!record(data) || !uuid(data.orderId) || !token(data.trackingToken)) return reply({ error: 'Invalid reference' }, 400);
    data = { orderId: data.orderId, hash: hash(data.trackingToken) };
  }
  const result = await rpc('commerce_customer_account_v1', { p_user: user.id, p_action: body.action, p_data: data });
  if (!result.ok) return reply({ error: 'Account update unavailable or invalid' }, result.error === 'ORDER_NOT_FOUND' ? 404 :
    result.error === 'UNAVAILABLE' ? 503 : 400);
  return reply({ data: result.data });
}
