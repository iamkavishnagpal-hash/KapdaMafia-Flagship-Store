import { customerAuthConfig, verifiedCustomer } from '@/lib/commerce/customer-auth';
import { readBody, record, rpc, sameOrigin, uuid } from '@/lib/commerce/checkout-server';

const reply = (data: unknown, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store' }
});
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  if (!customerAuthConfig()) return reply({ error: 'Sign-in is unavailable' }, 503);
  const user = await verifiedCustomer(request);
  if (!user || !uuid(user.id)) return reply({ error: 'Sign in to review a delivered purchase' }, 401);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid review' }, 400); }
  if (!record(body) || !uuid(body.productId) || !Number.isInteger(body.rating) ||
    Number(body.rating) < 1 || Number(body.rating) > 5 || typeof body.text !== 'string' ||
    body.text.trim().length < 20 || body.text.trim().length > 2000) return reply({ error: 'Invalid review' }, 400);
  const result = await rpc('commerce_review_submit_v1', {
    p_user: user.id, p_product: body.productId, p_rating: body.rating, p_body: body.text.trim()
  });
  if (!result.ok) {
    if (result.error === 'REVIEW_NOT_ELIGIBLE') return reply({ error: 'Only customers with a delivered, linked order can review this piece' }, 403);
    if (result.error === 'REVIEW_EXISTS') return reply({ error: 'You have already submitted a review for this piece' }, 409);
    return reply({ error: 'Reviews are temporarily unavailable' }, 503);
  }
  return reply({ status: 'pending' }, 201);
}
