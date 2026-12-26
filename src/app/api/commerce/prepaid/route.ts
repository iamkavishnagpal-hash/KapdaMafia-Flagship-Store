import { shippingForPin } from '@/lib/commerce/shipping-coverage';
import { NextResponse } from 'next/server';
import { hash, readBody, record, rpc, sameOrigin } from '@/lib/commerce/checkout-server';
import { parseCheckoutInput } from '@/lib/commerce/checkout-input';
import { createRazorpayTestOrder } from '@/lib/commerce/razorpay-test';
import { razorpayTestConfig } from '@/lib/commerce/razorpay-lifecycle';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = razorpayTestConfig();
  if (!config) return reply({ error: 'Prepaid checkout unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  const input = parseCheckoutInput(body);
  if (!input) return reply({ error: 'Invalid request' }, 400);
  const shipping = shippingForPin(config.serviceablePins, config.shipping, input.address.pincode);
  if (shipping === null) return reply({ error: 'PIN_NOT_SERVICEABLE' }, 422);
  const requestHash = 'razorpay:' + hash(JSON.stringify({ items: input.items, address: input.address,
    location: config.location, shipping, expected: input.expectedPaise }));
  const reserve = await rpc('commerce_prepaid_reserve_v1', { p_key: input.key, p_request_hash: requestHash,
    p_tracking_hash: hash(input.trackingToken), p_location: config.location, p_items: input.items,
    p_address: input.address, p_shipping: shipping, p_minutes: config.minutes, p_expected: input.expectedPaise });
  if (!reserve.ok) {
    const conflict = /STOCK_UNAVAILABLE|PRICE_CHANGED|IDEMPOTENCY_CONFLICT/.exec(reserve.error)?.[0];
    return reply({ error: conflict || 'Prepaid checkout unavailable' }, conflict ? 409 : 503);
  }
  const a = reserve.data;
  if (!record(a) || typeof a.orderId !== 'string' || !Number.isSafeInteger(a.amount) || Number(a.amount) !== input.expectedPaise)
    return reply({ error: 'Invalid reservation' }, 503);
  if (a.state === 'bound' && typeof a.providerOrderId === 'string')
    return reply({ data: { orderId: a.orderId, providerOrderId: a.providerOrderId, amount: a.amount, currency: 'INR', keyId: config.keyId } });
  if (a.claim !== true) return reply({ error: 'PAYMENT_REVIEW' }, 409);
  try {
    const provider = await createRazorpayTestOrder({ amountPaise: Number(a.amount), receipt: 'km_' + a.orderId.replaceAll('-','') }, config);
    const bound = await rpc('commerce_prepaid_bind_v1', { p_order: a.orderId, p_provider: provider.id, p_amount: provider.amount });
    if (!bound.ok) throw new Error('Binding unavailable');
    return reply({ data: { orderId: a.orderId, providerOrderId: provider.id, amount: provider.amount, currency: provider.currency, keyId: config.keyId } }, 201);
  } catch {
    // The provider may have accepted the request before a timeout. Never create another automatically.
    await rpc('commerce_prepaid_review_v1', { p_order: a.orderId });
    return reply({ error: 'PAYMENT_REVIEW' }, 503);
  }
}
