import { NextResponse } from 'next/server';
import { hash, readBody, record, rpc, sameOrigin, token, uuid } from '@/lib/commerce/checkout-server';
import { verifyRazorpayCheckout, fetchRazorpayTestPayment } from '@/lib/commerce/razorpay-test';
import { razorpayTestConfig } from '@/lib/commerce/razorpay-lifecycle';
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'Forbidden' }, 403);
  const config = razorpayTestConfig();
  if (!config) return reply({ error: 'Unavailable' }, 503);
  let body: unknown;
  try { body = await readBody(request); } catch { return reply({ error: 'Invalid request' }, 400); }
  if (!record(body) || !uuid(body.key) || !token(body.trackingToken) ||
    typeof body.paymentId !== 'string' || typeof body.signature !== 'string') return reply({ error: 'Invalid request' }, 400);
  const ref = await rpc('commerce_prepaid_callback_ref_v1', { p_key: body.key, p_hash: hash(body.trackingToken) });
  if (!ref.ok) return reply({ error: 'Unavailable' }, 503);
  if (typeof ref.data !== 'string' || !verifyRazorpayCheckout(ref.data, body.paymentId, body.signature, config.secret))
    return reply({ error: 'Invalid signature' }, 403);
  try {
    const payment = await fetchRazorpayTestPayment(body.paymentId, config);
    if (payment.orderId !== ref.data) return reply({ error: 'Payment mismatch' }, 409);
    const captured = await rpc('commerce_prepaid_capture_v1', { p_provider: payment.orderId, p_payment: payment.id,
      p_amount: payment.amount, p_currency: payment.currency, p_actor: config.actor });
    if (!captured.ok) return reply({ error: 'Payment pending review' }, 503);
    return reply({ data: { state: captured.data } });
  } catch { return reply({ data: { state: 'pending' } }, 202); }
}
