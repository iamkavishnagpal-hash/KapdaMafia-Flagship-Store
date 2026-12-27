import { revalidateTag } from 'next/cache';
import { verifiedCustomer } from '@/lib/commerce/customer-auth';
import { readBody, record, rpc, sameOrigin, uuid } from '@/lib/commerce/checkout-server';
import { requestPermit, permitFailure } from '@/lib/commerce/request-permit';

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const actor = await verifiedCustomer(request);
  if (!actor || !uuid(actor.id)) return reply({ error: 'Sign in required' }, 401);
  const permit = await requestPermit('session', 'catalog:' + actor.id);
  if (permit !== 'allow') return permitFailure(permit);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body)) return reply({ error: 'Invalid request' }, 400);
  let name: string, args: Record<string, unknown>;
  if (body.action === 'list' && uuid(body.locationId) &&
    (body.after === undefined || (typeof body.after === 'string' && /^[a-z0-9-]{0,120}$/.test(body.after)))) {
    name = 'commerce_catalog_drafts_v1';
    args = { p_actor: actor.id, p_location: body.locationId, p_after: body.after || '' };
  } else if (body.action === 'inspect' && uuid(body.locationId) && uuid(body.productId)) {
    name = 'commerce_catalog_inspect_v1';
    args = { p_actor: actor.id, p_location: body.locationId, p_product: body.productId };
  } else if (body.action === 'prepare' && uuid(body.locationId) && uuid(body.productId) &&
    Array.isArray(body.stock) && body.stock.length > 0 && body.stock.length <= 100 &&
    body.stock.every(item => record(item) && uuid(item.variantId) && Number.isSafeInteger(item.onHand) &&
      Number(item.onHand) >= 0 && Number(item.onHand) <= 1000000)) {
    name = 'commerce_catalog_review_prepare_v1';
    args = { p_actor: actor.id, p_location: body.locationId, p_product: body.productId,
      p_stock: body.stock.map(item => ({ variantId: item.variantId, onHand: item.onHand })) };
  } else if (body.action === 'confirm' && body.confirmed === true && uuid(body.requestId)) {
    name = 'commerce_catalog_review_confirm_v1';
    args = { p_actor: actor.id, p_request: body.requestId };
  } else return reply({ error: 'Invalid request' }, 400);
  const result = await rpc(name, args);
  if (!result.ok) {
    if (result.error.includes('FORBIDDEN')) return reply({ error: 'Forbidden' }, 403);
    if (/DRAFT_CHANGED|REVIEW_EXPIRED/.test(result.error)) return reply({ error: 'Review expired or draft changed' }, 409);
    if (/INVALID_DRAFT|INVALID_STOCK|COLOR_MEDIA_REQUIRED/.test(result.error)) return reply({ error: 'Invalid draft or stock' }, 400);
    return reply({ error: 'Catalog review unavailable' }, 503);
  }
  if (body.action === 'confirm') revalidateTag('commerce-public-catalog', { expire: 0 });
  return reply({ data: result.data });
}
