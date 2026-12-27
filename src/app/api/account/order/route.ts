import { customerAuthConfig, verifiedCustomer } from '@/lib/commerce/customer-auth';
import { readBody, record, rpc, sameOrigin, uuid } from '@/lib/commerce/checkout-server';
import { isTracking } from '@/lib/commerce/tracking-result';

const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store' }
});
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  if (!customerAuthConfig()) return reply({ error: 'Account unavailable' }, 503);
  const user = await verifiedCustomer(request);
  if (!user || !uuid(user.id)) return reply({ error: 'Sign in required' }, 401);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || !uuid(body.orderId)) return reply({ error: 'Invalid order' }, 400);
  const result = await rpc('commerce_customer_track_v1', { p_user: user.id, p_order: body.orderId });
  if (!result.ok) return reply({ error: 'Tracking unavailable' }, 503);
  if (!result.data) return reply({ error: 'Order not found' }, 404);
  if (!isTracking(result.data)) return reply({ error: 'Tracking unavailable' }, 503);
  return reply({ data: result.data });
}
