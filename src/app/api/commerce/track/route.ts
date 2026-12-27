import { requestPermit, permitFailure } from '@/lib/commerce/request-permit';
import { NextResponse } from 'next/server';
import { hash, readBody, record, rpc, sameOrigin, token, uuid } from '@/lib/commerce/checkout-server';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || !uuid(body.orderId) || !token(body.trackingToken)) return reply({ error: 'Invalid reference' }, 400);
  const permit = await requestPermit('track', body.orderId);
  if (permit !== 'allow') return permitFailure(permit);
  const result = await rpc('commerce_track_v2', { p_order: body.orderId, p_hash: hash(body.trackingToken) });
  if (!result.ok) return reply({ error: 'Tracking unavailable' }, 503);
  if (!result.data) return reply({ error: 'Order not found' }, 404);
  return reply({ data: result.data });
}
